import {
  type ExtractPropTypes,
  type ExtractPublicPropTypes,
  type PropType,
  type SetupContext,
  computed,
  inject,
  onMounted,
  onUnmounted,
  provide,
  ref,
  watch,
  watchEffect,
} from 'vue';
import { Attribute, type AttributeConfig } from '../utils/attribute';
import {
  type DateSource,
  addDays,
  addMonths,
  addYears,
} from '../utils/date/helpers';
import { type DateRangeCell, DateRangeContext } from '../utils/date/range';
import { getDefault } from '../utils/defaults';
import {
  type CustomElement,
  arrayHasItems,
  has,
  head,
  isBoolean,
  last,
} from '../utils/helpers';
import {
  type CalendarDay,
  type CalendarWeek,
  type Page,
  type PageAddress,
  type TitlePosition,
  addPages as _addPages,
  getPageAddressForDate,
  pageIsAfterPage,
  pageIsBeforePage,
  pageIsBetweenPages,
  pageIsEqualToPage,
  pageIsValid,
  pageRangeToArray,
} from '../utils/page';
import { type PopoverVisibility, hidePopover } from '../utils/popovers';
import { addHorizontalSwipeHandler } from '../utils/touch';
import { createWatcherController } from '../utils/watchers';
import { propsDef as basePropsDef, useOrCreateBase } from './base';
import { provideSlots } from './slots';

export type CalendarView = 'daily' | 'weekly' | 'monthly';

export type MoveTarget = DateSource | PageAddress;

export type MoveTransition = 'none' | 'fade' | 'slide-v' | 'slide-h';

export interface MoveOptions {
  position: number;
  view: CalendarView;
  transition: MoveTransition;
  force: boolean;
  fromPage: PageAddress;
  toPage: PageAddress;
}

export interface RefreshOptions {
  page: PageAddress;
  position: number;
  force: boolean;
  transition: MoveTransition;
}

export type DayCells = Record<
  number,
  { day: CalendarDay; cells: DateRangeCell<Attribute>[] }
>;

export type CalendarProps = Readonly<ExtractPublicPropTypes<typeof propsDef>>;

type CalendarInternalProps = Readonly<ExtractPropTypes<typeof propsDef>>;

type IContainer = Pick<Element, 'querySelector'> & CustomElement;

export type CalendarContext = ReturnType<typeof createCalendar>;

export const calendarPropsDef = {
  view: {
    type: String as PropType<CalendarView>,
    default: 'monthly',
    validator(value: string) {
      return ['daily', 'weekly', 'monthly'].includes(value);
    },
  },
  rows: {
    type: Number,
    default: 1,
  },
  columns: {
    type: Number,
    default: 1,
  },
  step: Number,
  titlePosition: {
    type: String as PropType<TitlePosition>,
    default: () => getDefault('titlePosition') as TitlePosition,
  },
  navVisibility: {
    type: String as PropType<PopoverVisibility>,
    default: () => getDefault('navVisibility') as PopoverVisibility,
  },
  showWeeknumbers: [Boolean, String],
  showIsoWeeknumbers: [Boolean, String],
  expanded: Boolean,
  borderless: Boolean,
  transparent: Boolean,
  initialPage: Object as PropType<PageAddress>,
  initialPagePosition: { type: Number, default: 1 },
  minPage: Object as PropType<PageAddress>,
  maxPage: Object as PropType<PageAddress>,
  transition: String as PropType<MoveTransition>,
  attributes: Array as PropType<Array<AttributeConfig>>,
  trimWeeks: Boolean,
  disablePageSwipe: Boolean,
};

export const propsDef = {
  ...basePropsDef,
  ...calendarPropsDef,
};

export const emitsDef = [
  'dayclick',
  'daymouseenter',
  'daymouseleave',
  'dayfocusin',
  'dayfocusout',
  'daykeydown',
  'weeknumberclick',
  'transition-start',
  'transition-end',
  'did-move',
  'update:view',
  'update:pages',
];

const contextKey = Symbol('__vc_calendar_context__');

export function createCalendar(
  props: CalendarInternalProps,
  { slots, emit }: Pick<SetupContext, 'slots' | 'emit'>,
) {
  // #region Refs

  const containerRef = ref<IContainer | null>(null);
  const focusedDay = ref<CalendarDay | null>(null);
  const focusableDay = ref(new Date().getDate());
  const inTransition = ref(false);
  const navPopoverId = ref(Symbol());
  const dayPopoverId = ref(Symbol());
  const _view = ref(props.view);
  const _pages = ref<Page[]>([]);
  const transitionName = ref('');
  const pageTransitionNames = ref<Record<number, string>>({});

  // #endregion

  // Non-reactive util vars
  let transitionPromise: any = null;
  const pageTransitionPromises = new Map<number, (value: boolean) => void>();
  const transitioningPages = new Set<number>();
  let removeHandlers: any = null;
  const { handleWatcher, skipWatcher } = createWatcherController();

  provideSlots(slots);

  const {
    theme,
    color,
    displayMode,
    locale,
    masks,
    minDate,
    maxDate,
    normalizedMinDate,
    normalizedMaxDate,
    disabledAttribute,
    disabledDates,
  } = useOrCreateBase(props);

  // #region Computed

  const count = computed(() => props.rows * props.columns);

  const isPeriodLayout = computed(
    () => props.rows === 2 && props.columns === 1,
  );

  const layoutRows = computed(() => (isPeriodLayout.value ? 1 : props.rows));

  const layoutColumns = computed(() =>
    isPeriodLayout.value ? 2 : props.columns,
  );

  const step = computed(() => props.step || count.value);

  const firstPage = computed(() => head(_pages.value) ?? null);

  const lastPage = computed(() => last(_pages.value) ?? null);

  const minPage = computed(
    () =>
      props.minPage ||
      (normalizedMinDate.value
        ? getDateAddress(normalizedMinDate.value)
        : null),
  );

  const maxPage = computed(
    () =>
      props.maxPage ||
      (normalizedMaxDate.value
        ? getDateAddress(normalizedMaxDate.value)
        : null),
  );

  const navVisibility = computed(() => props.navVisibility);

  const showWeeknumbers = computed(() => !!props.showWeeknumbers);

  const showIsoWeeknumbers = computed(() => !!props.showIsoWeeknumbers);

  const isMonthly = computed(() => _view.value === 'monthly');
  const isWeekly = computed(() => _view.value === 'weekly');
  const isDaily = computed(() => _view.value === 'daily');

  // #endregion Computed

  // #region Methods

  const onTransitionBeforeEnter = () => {
    inTransition.value = true;
    emit('transition-start');
  };

  const onTransitionAfterEnter = () => {
    inTransition.value = false;
    emit('transition-end');
    if (transitionPromise) {
      transitionPromise.resolve(true);
      transitionPromise = null;
    }
  };

  const onPageTransitionBeforeEnter = (position: number) => {
    transitioningPages.add(position);
    inTransition.value = true;
    emit('transition-start');
  };

  const onPageTransitionAfterEnter = (position: number) => {
    transitioningPages.delete(position);
    inTransition.value = transitioningPages.size > 0;
    emit('transition-end');
    pageTransitionPromises.get(position)?.(true);
    pageTransitionPromises.delete(position);
  };

  const getPageIndex = (position = 1) =>
    position > 0 ? position - 1 : count.value + position;

  const getPagePosition = (target: EventTarget | null) => {
    const pane = (target as Element | null)?.closest?.(
      '.vc-pane[data-vc-page-position]',
    );
    return Number(pane?.getAttribute('data-vc-page-position')) || 1;
  };

  const addPages = (
    address: PageAddress,
    count: number,
    view = _view.value,
  ) => {
    return _addPages(address, count, view, locale.value);
  };

  const getDateAddress = (date: DateSource) => {
    return getPageAddressForDate(date, _view.value, locale.value);
  };

  const getPeriodPageAdjustment = (target: PageAddress, position = 1) => {
    const index = getPageIndex(position);
    const otherIndex = index === 0 ? 1 : 0;
    const otherPage = _pages.value[otherIndex];
    if (!otherPage) return null;
    const staysOrdered =
      index === 0
        ? pageIsBeforePage(target, otherPage)
        : pageIsAfterPage(target, otherPage);
    if (staysOrdered) return null;
    return {
      index: otherIndex,
      page: addPages(target, index === 0 ? 1 : -1),
    };
  };

  const refreshDisabled = (day: CalendarDay) => {
    if (!disabledAttribute.value || !attributeContext.value) return;
    day.isDisabled = attributeContext.value.cellExists(
      disabledAttribute.value.key,
      day.dayIndex,
    );
  };

  const refreshFocusable = (day: CalendarDay) => {
    day.isFocusable = day.inMonth && day.day === focusableDay.value;
  };

  const forDays = (pages: Page[], fn: (day: CalendarDay) => boolean | void) => {
    for (const page of pages) {
      for (const day of page.days) {
        if (fn(day) === false) return;
      }
    }
  };

  const days = computed(() =>
    _pages.value.reduce((result: CalendarDay[], page: Page) => {
      result.push(...page.viewDays);
      return result;
    }, [] as CalendarDay[]),
  );

  const attributes = computed(() => {
    const result: Attribute[] = [];
    (props.attributes || []).forEach((attr, i) => {
      if (!attr || !attr.dates) return;
      result.push(
        new Attribute(
          {
            ...attr,
            order: attr.order || 0,
          },
          theme.value,
          locale.value,
        ),
      );
    });
    if (disabledAttribute.value) {
      result.push(disabledAttribute.value);
    }
    return result;
  });

  const hasAttributes = computed(() => arrayHasItems(attributes.value));

  const attributeContext = computed(() => {
    const ctx = new DateRangeContext();
    // Adjacent panes repeat their leading and trailing dates. Sort and deduplicate
    // them, or repeating attributes will happily paint the same highlight twice.
    const attributeDays = [
      ...new Map(days.value.map(day => [day.dayIndex, day])).values(),
    ].sort((a, b) => a.dayIndex - b.dayIndex);
    attributes.value.forEach(attr => {
      attr.ranges.forEach(range => {
        ctx.render(attr, range, attributeDays);
      });
    });
    return ctx;
  });

  const dayCells = computed(() => {
    return days.value.reduce((result, day) => {
      result[day.dayIndex] = { day, cells: [] };
      result[day.dayIndex].cells.push(...attributeContext.value.getCells(day));
      return result;
    }, {} as DayCells);
  });

  const getWeeknumberPosition = (column: number, columnFromEnd: number) => {
    const showWeeknumbers = props.showWeeknumbers || props.showIsoWeeknumbers;
    if (showWeeknumbers == null) return '';
    if (isBoolean(showWeeknumbers)) {
      return showWeeknumbers ? 'left' : '';
    }
    if (showWeeknumbers.startsWith('right')) {
      return columnFromEnd > 1 ? 'right' : showWeeknumbers;
    }
    return column > 1 ? 'left' : showWeeknumbers;
  };

  const getPageForAttributes = () => {
    if (!hasAttributes.value) return null;
    const attr =
      attributes.value.find(attr => attr.pinPage) || attributes.value[0];
    if (!attr || !attr.hasRanges) return null;
    const [range] = attr.ranges;
    const date = range.start?.date || range.end?.date;
    return date ? getDateAddress(date) : null;
  };

  const getDefaultInitialPage = () => {
    // 1. Try existing first page
    if (pageIsValid(firstPage.value)) return firstPage.value as PageAddress;
    // 2. Try the first attribute
    const page = getPageForAttributes();
    if (pageIsValid(page)) return page as PageAddress;
    // 3. Use today's page
    return getDateAddress(new Date());
  };

  const getTargetPageRange = (
    page: PageAddress,
    opts: Partial<MoveOptions> = {},
  ) => {
    const { view = _view.value, position = 1, force } = opts;
    const pagesToAdd = position > 0 ? 1 - position : -(count.value + position);
    let fromPage = addPages(page, pagesToAdd, view);
    let toPage = addPages(fromPage!, count.value - 1, view);

    // Adjust range for min/max if not forced
    if (!force) {
      if (pageIsBeforePage(fromPage, minPage.value)) {
        fromPage = minPage.value!;
      } else if (pageIsAfterPage(toPage, maxPage.value)) {
        fromPage = addPages(maxPage.value!, 1 - count.value);
      }
      toPage = addPages(fromPage!, count.value - 1);
    }
    return { fromPage, toPage };
  };

  const getPageTransition = (
    oldPage: Page,
    newPage: Page,
    defaultTransition = '',
  ) => {
    if (defaultTransition === 'none' || defaultTransition === 'fade')
      return defaultTransition;
    // Moving to a different view
    if (oldPage?.view !== newPage?.view) return 'fade';
    // Moving to a previous page
    const moveNext = pageIsAfterPage(newPage, oldPage);
    const movePrev = pageIsBeforePage(newPage, oldPage);
    if (!moveNext && !movePrev) {
      return 'fade';
    }
    // Vertical slide
    if (defaultTransition === 'slide-v') {
      return movePrev ? 'slide-down' : 'slide-up';
    }
    // Horizontal slide
    return movePrev ? 'slide-right' : 'slide-left';
  };

  const refreshPages = (opts: Partial<RefreshOptions> = {}) => {
    return new Promise<boolean>((resolve, reject) => {
      const {
        position = 1,
        force = false,
        transition = props.transition,
      } = opts;
      const page = pageIsValid(opts.page)
        ? opts.page!
        : getDefaultInitialPage();
      const { fromPage } = getTargetPageRange(page, {
        position,
        force,
      });
      const oldPages = _pages.value;
      const pageAddresses = Array.from({ length: count.value }, (_, i) =>
        addPages(fromPage!, i),
      );
      if (isPeriodLayout.value && oldPages.length === count.value) {
        oldPages.forEach(({ day, week, month, year }, i) => {
          pageAddresses[i] = { day, week, month, year };
        });
        if (pageIsValid(opts.page)) {
          pageAddresses[getPageIndex(position)] = page;
          const adjustment = getPeriodPageAdjustment(page, position);
          if (adjustment) pageAddresses[adjustment.index] = adjustment.page;
        }
      }
      // Create the new pages
      const pages: Page[] = [];
      for (let i = 0; i < count.value; i++) {
        const newPage = pageAddresses[i];
        const position = i + 1;
        const row = Math.ceil(position / layoutColumns.value);
        const rowFromEnd = layoutRows.value - row + 1;
        const column = position % layoutColumns.value || layoutColumns.value;
        const columnFromEnd = layoutColumns.value - column + 1;
        const weeknumberPosition = getWeeknumberPosition(column, columnFromEnd);
        pages.push(
          locale.value.getPage({
            ...newPage,
            view: _view.value,
            titlePosition: props.titlePosition,
            trimWeeks: props.trimWeeks,
            position,
            row,
            rowFromEnd,
            column,
            columnFromEnd,
            showWeeknumbers: showWeeknumbers.value,
            showIsoWeeknumbers: showIsoWeeknumbers.value,
            weeknumberPosition,
          }),
        );
      }
      if (isPeriodLayout.value && isMonthly.value) {
        const weekCount = Math.max(
          ...pages.map(currentPage => currentPage.viewWeeks.length),
        );
        pages.forEach(currentPage => {
          currentPage.viewWeeks = currentPage.weeks.slice(0, weekCount);
        });
      }
      if (isPeriodLayout.value) {
        const transitions: Promise<boolean>[] = [];
        pages.forEach((newPage, i) => {
          const oldPage = oldPages[i];
          const changed =
            oldPage &&
            (!pageIsEqualToPage(oldPage, newPage) ||
              oldPage.view !== newPage.view);
          const name = changed
            ? getPageTransition(oldPage, newPage, transition)
            : 'none';
          if (changed || !oldPage) {
            pageTransitionNames.value[newPage.position] = name;
          }
          if (changed) {
            // A second move can replace an entering pane before its hook runs.
            // Settle its caller before registering the replacement transition.
            pageTransitionPromises.get(newPage.position)?.(true);
            pageTransitionPromises.delete(newPage.position);
          }
          if (changed && name !== 'none') {
            transitions.push(
              new Promise(resolve => {
                pageTransitionPromises.set(newPage.position, resolve);
              }),
            );
          }
        });
        _pages.value = pages;
        Promise.all(transitions).then(() => resolve(true), reject);
        return;
      }
      if (pageTransitionPromises.size || transitioningPages.size) {
        pageTransitionPromises.forEach(resolve => resolve(true));
        pageTransitionPromises.clear();
        transitioningPages.clear();
        inTransition.value = false;
      }
      // Assign the transition
      transitionName.value = getPageTransition(
        _pages.value[0],
        pages[0],
        transition,
      );
      // Assign the new pages
      _pages.value = pages;
      // Cache or resolve transition promise
      if (transitionName.value && transitionName.value !== 'none') {
        transitionPromise = {
          resolve,
          reject,
        };
      } else {
        resolve(true);
      }
    });
  };

  const targetBy = (pages: number, opts: Partial<MoveOptions> = {}) => {
    const fromPage =
      (isPeriodLayout.value
        ? _pages.value[getPageIndex(opts.position)]
        : firstPage.value) ?? getDateAddress(new Date());
    return addPages(fromPage, pages);
  };

  const canMove = (target: MoveTarget, opts: Partial<MoveOptions> = {}) => {
    const page = pageIsValid(target as PageAddress)
      ? (target as Page)
      : getDateAddress(target as DateSource);
    if (isPeriodLayout.value) {
      const index = getPageIndex(opts.position);
      if (!Number.isInteger(index) || index < 0 || index >= count.value)
        return false;
      opts.fromPage = page;
      opts.toPage = page;
      const adjustment = getPeriodPageAdjustment(page, opts.position);
      return (
        pageIsBetweenPages(page, minPage.value, maxPage.value) &&
        (!adjustment ||
          pageIsBetweenPages(adjustment.page, minPage.value, maxPage.value))
      );
    }
    // Calculate new page range without adjusting to min/max
    Object.assign(
      opts,
      getTargetPageRange(page, {
        ...opts,
        force: true,
      }),
    );
    // Verify we can move to any pages in the target range
    const pagesInRange = pageRangeToArray(
      opts.fromPage!,
      opts.toPage!,
      _view.value,
      locale.value,
    ).map(p => pageIsBetweenPages(p, minPage.value, maxPage.value));
    return pagesInRange.some(val => val);
  };

  const canMoveBy = (pages: number, opts: Partial<MoveOptions> = {}) => {
    return canMove(targetBy(pages, opts), opts);
  };

  const canMovePrev = computed(() => canMoveBy(-step.value));

  const canMoveNext = computed(() => canMoveBy(step.value));

  const move = async (target: MoveTarget, opts: Partial<MoveOptions> = {}) => {
    // Return if we can't move to this page
    const allowed = canMove(target, opts);
    if (!opts.fromPage || (!opts.force && !allowed)) return false;
    // Move to new `fromPage` if it's different from the current one
    const currentPage = isPeriodLayout.value
      ? _pages.value[getPageIndex(opts.position)]
      : firstPage.value;
    if (
      !pageIsEqualToPage(opts.fromPage, currentPage) ||
      (opts.view && opts.view !== _view.value)
    ) {
      // Hide nav popover for good measure
      hidePopover({
        id: navPopoverId.value,
        target: containerRef.value,
        hideDelay: 0,
      });
      // Quietly change view if needed
      if (opts.view) {
        skipWatcher('view', 10);
        _view.value = opts.view;
      }
      const moved = await refreshPages({
        ...opts,
        page: opts.fromPage,
        position: isPeriodLayout.value ? opts.position : 1,
        force: true,
      });
      if (!moved) return false;
      emit('did-move', _pages.value);
    }
    return true;
  };

  const moveBy = (pages: number, opts: Partial<MoveOptions> = {}) => {
    return move(targetBy(pages, opts), opts);
  };

  const movePrev = () => {
    return moveBy(-step.value);
  };

  const moveNext = () => {
    return moveBy(step.value);
  };

  const canMovePeriodPrev = computed(() => canMoveBy(-1));

  const canMovePeriodNext = computed(() => canMoveBy(1));

  const movePeriodPrev = (position = 1) => {
    return moveBy(-1, { position });
  };

  const movePeriodNext = (position = 1) => {
    return moveBy(1, { position });
  };

  const tryFocusDate = (date: Date, opts: Partial<MoveOptions> = {}) => {
    const inMonth = isMonthly.value ? '.in-month' : '';
    const daySelector = `.id-${locale.value.getDayId(date)}${inMonth}`;
    const selector = `${daySelector}.vc-focusable, ${daySelector} .vc-focusable`;
    const el =
      isPeriodLayout.value && opts.position != null
        ? containerRef.value?.querySelector(
            `.vc-pane-content:not([class*="-leave-active"]) .vc-pane[data-vc-page-position="${getPageIndex(opts.position) + 1}"]`,
          )
        : containerRef.value;
    if (el) {
      const focusableEl = el.querySelector(selector) as HTMLElement;
      if (focusableEl) {
        focusableEl.focus();
        return true;
      }
    }
    return false;
  };

  const focusDate = async (date: Date, opts: Partial<MoveOptions> = {}) => {
    if (tryFocusDate(date, opts)) return true;
    // Move to the given date
    await move(date, opts);
    return tryFocusDate(date, opts);
  };

  const onDayClick = (day: CalendarDay, event: MouseEvent) => {
    focusableDay.value = day.day;
    emit('dayclick', day, event);
  };

  const onDayMouseenter = (day: CalendarDay, event: MouseEvent) => {
    emit('daymouseenter', day, event);
  };

  const onDayMouseleave = (day: CalendarDay, event: MouseEvent) => {
    emit('daymouseleave', day, event);
  };

  const onDayFocusin = (day: CalendarDay, event: FocusEvent | null) => {
    focusableDay.value = day.day;
    focusedDay.value = day;
    day.isFocused = true;
    emit('dayfocusin', day, event);
  };

  const onDayFocusout = (day: CalendarDay, event: FocusEvent) => {
    focusedDay.value = null;
    day.isFocused = false;
    emit('dayfocusout', day, event);
  };

  const onDayKeydown = (day: CalendarDay, event: KeyboardEvent) => {
    emit('daykeydown', day, event);
    const date = day.noonDate;
    let newDate = null;
    switch (event.key) {
      case 'ArrowLeft': {
        // Move to previous day
        newDate = addDays(date, -1);
        break;
      }
      case 'ArrowRight': {
        // Move to next day
        newDate = addDays(date, 1);
        break;
      }
      case 'ArrowUp': {
        // Move to previous week
        newDate = addDays(date, -7);
        break;
      }
      case 'ArrowDown': {
        // Move to next week
        newDate = addDays(date, 7);
        break;
      }
      case 'Home': {
        // Move to first weekday position
        newDate = addDays(date, -day.weekdayPosition + 1);
        break;
      }
      case 'End': {
        // Move to last weekday position
        newDate = addDays(date, day.weekdayPositionFromEnd);
        break;
      }
      case 'PageUp': {
        if (event.altKey) {
          // Move to previous year w/ Alt/Option key
          newDate = addYears(date, -1);
        } else {
          // Move to previous month
          newDate = addMonths(date, -1);
        }
        break;
      }
      case 'PageDown': {
        if (event.altKey) {
          // Move to next year w/ Alt/Option key
          newDate = addYears(date, 1);
        } else {
          // Move to next month
          newDate = addMonths(date, 1);
        }
        break;
      }
    }
    if (newDate) {
      event.preventDefault();
      const opts = isPeriodLayout.value
        ? { position: getPagePosition(event.target) }
        : {};
      focusDate(newDate, opts).catch();
    }
  };

  const onKeydown = (event: KeyboardEvent) => {
    const day = focusedDay.value;
    if (day != null) {
      onDayKeydown(day, event);
    }
  };

  const onWeeknumberClick = (week: CalendarWeek, event: MouseEvent) => {
    emit('weeknumberclick', week, event);
  };

  // #endregion Methods

  // #region Lifecycle methods

  // Created

  refreshPages({
    page: props.initialPage,
    position: props.initialPagePosition,
  });

  // Mounted

  onMounted(() => {
    if (!props.disablePageSwipe && containerRef.value) {
      // Add swipe handler to move to next and previous pages
      removeHandlers = addHorizontalSwipeHandler(
        containerRef.value,
        ({ toLeft = false, toRight = false, startTarget = null }) => {
          if (isPeriodLayout.value) {
            const position = getPagePosition(startTarget);
            if (toLeft) movePeriodNext(position);
            else if (toRight) movePeriodPrev(position);
            return;
          }
          if (toLeft) {
            moveNext();
          } else if (toRight) {
            movePrev();
          }
        },
        getDefault('touch'),
      );
    }
  });

  // Unmounted
  onUnmounted(() => {
    _pages.value = [];
    pageTransitionPromises.forEach(resolve => resolve(false));
    pageTransitionPromises.clear();
    if (removeHandlers) removeHandlers();
  });

  // #endregion Lifecycle methods

  // #region Watch

  watch(
    () => locale.value,
    () => {
      refreshPages();
    },
  );

  watch([count, layoutRows, layoutColumns], () => refreshPages());

  watch(
    () => props.view,
    () => (_view.value = props.view),
  );

  watch(
    () => _view.value,
    () => {
      handleWatcher('view', () => {
        refreshPages();
      });
      emit('update:view', _view.value);
    },
  );

  watch(
    () => focusableDay.value,
    () => {
      forDays(_pages.value, day => refreshFocusable(day));
    },
  );

  watchEffect(() => {
    emit('update:pages', _pages.value);
    // Refresh state for days
    forDays(_pages.value, day => {
      // Refresh disabled state
      refreshDisabled(day);
      // Refresh focusable state
      refreshFocusable(day);
    });
  });

  // #endregion Watch

  const context = {
    emit,
    containerRef,
    focusedDay,
    inTransition,
    navPopoverId,
    dayPopoverId,
    view: _view,
    pages: _pages,
    transitionName,
    pageTransitionNames,
    theme,
    color,
    displayMode,
    locale,
    masks,
    attributes,
    disabledAttribute,
    disabledDates,
    attributeContext,
    days,
    dayCells,
    count,
    step,
    isPeriodLayout,
    layoutRows,
    layoutColumns,
    firstPage,
    lastPage,
    canMovePrev,
    canMoveNext,
    minPage,
    maxPage,
    isMonthly,
    isWeekly,
    isDaily,
    navVisibility,
    showWeeknumbers,
    showIsoWeeknumbers,
    getDateAddress,
    canMove,
    canMoveBy,
    move,
    moveBy,
    movePrev,
    moveNext,
    canMovePeriodPrev,
    canMovePeriodNext,
    movePeriodPrev,
    movePeriodNext,
    onTransitionBeforeEnter,
    onTransitionAfterEnter,
    onPageTransitionBeforeEnter,
    onPageTransitionAfterEnter,
    tryFocusDate,
    focusDate,
    onKeydown,
    onDayKeydown,
    onDayClick,
    onDayMouseenter,
    onDayMouseleave,
    onDayFocusin,
    onDayFocusout,
    onWeeknumberClick,
  };
  provide(contextKey, context);
  return context;
}

export function useCalendar(): CalendarContext {
  const context = inject<CalendarContext>(contextKey);
  if (context) return context;
  throw new Error(
    'Calendar context missing. Please verify this component is nested within a valid context provider.',
  );
}
