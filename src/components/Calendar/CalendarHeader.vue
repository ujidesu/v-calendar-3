<template>
  <div
    class="vc-header"
    :class="{ 'is-lg': isLg, 'is-xl': isXl, 'is-2xl': is2xl }"
    :style="gridStyle"
  >
    <button
      v-if="show.prev"
      type="button"
      class="vc-arrow vc-prev vc-focus"
      :disabled="!canMovePrev_"
      @click="movePrev_"
      @keydown.space.enter="movePrev_"
    >
      <CalendarSlot name="header-prev-button" :disabled="!canMovePrev_">
        <BaseIcon name="ChevronLeft" size="24" />
      </CalendarSlot>
    </button>
    <div v-if="show.title" class="vc-title-wrapper">
      <CalendarSlot name="header-title-wrapper">
        <button type="button" class="vc-title" v-popover="navPopoverOptions">
          <CalendarSlot name="header-title" :title="page.title">
            <span>{{ page.title }}</span>
          </CalendarSlot>
        </button>
      </CalendarSlot>
    </div>
    <button
      v-if="show.next"
      type="button"
      class="vc-arrow vc-next vc-focus"
      :disabled="!canMoveNext_"
      @click="moveNext_"
      @keydown.space.enter="moveNext_"
    >
      <CalendarSlot name="header-next-button" :disabled="!canMoveNext_">
        <BaseIcon name="ChevronRight" size="24" />
      </CalendarSlot>
    </button>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useCalendar } from '../../use/calendar';
import { Page } from '../../utils/page';
import { popoverDirective as vPopover } from '../../utils/popovers';
import BaseIcon from '../BaseIcon/BaseIcon.vue';
import CalendarSlot from './CalendarSlot.vue';

const props = defineProps<{
  page: Page;
  layout?: string;
  isLg?: boolean;
  isXl?: boolean;
  is2xl?: boolean;
  hideTitle?: boolean;
  hideArrows?: boolean;
  periodNavigation?: boolean;
}>();

const {
  navPopoverId,
  navVisibility,
  canMovePrev,
  movePrev,
  canMoveNext,
  moveNext,
  canMoveBy,
  movePeriodPrev,
  movePeriodNext,
} = useCalendar();

const canMovePrev_ = computed(() =>
  props.periodNavigation
    ? canMoveBy(-1, { position: props.page.position })
    : canMovePrev.value,
);
const canMoveNext_ = computed(() =>
  props.periodNavigation
    ? canMoveBy(1, { position: props.page.position })
    : canMoveNext.value,
);
const movePrev_ = () =>
  props.periodNavigation ? movePeriodPrev(props.page.position) : movePrev();
const moveNext_ = () =>
  props.periodNavigation ? movePeriodNext(props.page.position) : moveNext();

const navPlacement = computed(() => {
  switch (props.page.titlePosition) {
    case 'left':
      return 'bottom-start';
    case 'right':
      return 'bottom-end';
    default:
      return 'bottom';
  }
});
const navPopoverOptions = computed(() => {
  const { page } = props;
  return {
    id: navPopoverId.value,
    visibility: navVisibility.value,
    placement: navPlacement.value,
    modifiers: [{ name: 'flip', options: { fallbackPlacements: ['bottom'] } }],
    data: { page },
    isInteractive: true,
  };
});
const titleLeft = computed(() => props.page.titlePosition.includes('left'));
const titleRight = computed(() => props.page.titlePosition.includes('right'));
const layout_ = computed(() => {
  if (props.layout) return props.layout;
  if (titleLeft.value) return 'tu-pn';
  if (titleRight.value) return 'pn-tu';
  return 'p-tu-n;';
});
const show = computed(() => {
  return {
    prev: layout_.value.includes('p') && !props.hideArrows,
    title: layout_.value.includes('t') && !props.hideTitle,
    next: layout_.value.includes('n') && !props.hideArrows,
  };
});
const gridStyle = computed(() => {
  if (props.periodNavigation && !props.layout) {
    return {
      gridTemplateColumns: '[prev] auto [title] minmax(0, 1fr) [next] auto',
    };
  }
  const gridTemplateColumns = layout_.value
    .split('')
    .map(l => {
      switch (l) {
        case 'p':
          return '[prev] auto';
        case 'n':
          return '[next] auto';
        case 't':
          return '[title] auto';
        case '-':
          return '1fr';
        default:
          return '';
      }
    })
    .join(' ');
  return { gridTemplateColumns };
});
</script>

<style lang="css">
.vc-header {
  display: grid;
  width: 100%;
  min-width: 0;
  grid-gap: var(--vc-header-gap);
  align-items: center;
  height: var(--vc-header-height);
  margin-top: var(--vc-header-margin-top);
  padding: var(--vc-header-padding);

  &.is-lg {
    font-size: var(--vc-text-lg);
  }
  &.is-xl {
    font-size: var(--vc-text-xl);
  }
  &.is-2xl {
    font-size: var(--vc-text-2xl);
  }

  .vc-title-wrapper {
    grid-row: 1;
    grid-column: title;
    min-width: 0;
    justify-self: center;
  }
  .vc-prev {
    grid-row: 1;
    grid-column: prev;
  }
  .vc-next {
    grid-row: 1;
    grid-column: next;
  }

  .vc-title,
  .vc-prev,
  .vc-next {
    display: flex;
    align-items: center;
    border: 0;
    border-radius: var(--vc-rounded);
    pointer-events: auto;
    user-select: none;
    cursor: pointer;
  }

  .vc-title {
    color: var(--vc-header-title-color);
    font-size: var(--vc-header-title-font-size);
    font-weight: var(--vc-font-semibold);
    text-transform: var(--vc-header-title-text-transform);
    white-space: nowrap;
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    padding: var(--vc-header-title-padding);
    margin: 0;
    line-height: var(--vc-header-title-line-height);
    &:hover {
      opacity: 0.75;
    }
  }

  .vc-arrow {
    display: flex;
    justify-content: center;
    align-items: center;
    color: var(--vc-header-arrow-color);
    width: var(--vc-header-arrow-width);
    height: var(--vc-header-arrow-height);
    margin: 0;
    padding: var(--vc-header-arrow-padding);
    scale: var(--vc-header-arrow-scale);
    &:hover {
      background: var(--vc-header-arrow-hover-bg);
    }
    &:disabled {
      opacity: 0.25;
      pointer-events: none;
    }
  }
}
</style>
