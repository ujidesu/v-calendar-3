import Calendar from '@/components/Calendar/Calendar.vue';
import type { CalendarDay } from '@/utils/page';
import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import { testNavigationMethods, testNavigationProps } from './navigation';
import { testCalendarSlots } from './slots';

describe('Calendar', () => {
  describe(':props', () => {
    testNavigationProps(ctx => mount(Calendar, ctx));
  });

  describe(':methods', () => {
    testNavigationMethods(ctx => mount(Calendar, ctx));
  });

  describe(':slots', () => {
    testCalendarSlots(ctx => mount(Calendar, ctx));
  });

  describe(':period layout', () => {
    it('renders rows=2 as two horizontal panes with complete headers', () => {
      const wrapper = mount(Calendar, {
        props: {
          rows: 2,
          initialPage: { year: 2024, month: 1 },
          transition: 'none',
        },
      });

      expect(wrapper.find('.vc-pane-header-wrapper').exists()).toBe(false);
      expect(wrapper.find('.vc-pane-layout').attributes('style')).toContain(
        'grid-template-columns: repeat(2, 1fr)',
      );

      const panes = wrapper.findAll('.vc-pane');
      expect(panes).toHaveLength(2);
      expect(panes[0].classes()).toContain('column-1');
      expect(panes[1].classes()).toContain('column-2');
      expect(panes[0].findAll('.vc-arrow')).toHaveLength(2);
      expect(panes[1].findAll('.vc-arrow')).toHaveLength(2);
      expect(panes.map(pane => pane.find('.vc-title').text())).toEqual([
        'January 2024',
        'February 2024',
      ]);
    });

    it('navigates separately and adjusts the other pane when months meet', async () => {
      const wrapper = mount(Calendar, {
        props: {
          rows: 2,
          initialPage: { year: 2024, month: 1 },
          transition: 'none',
        },
      });

      await wrapper
        .findAll('.vc-pane')[1]
        .find('.vc-arrow.vc-next')
        .trigger('click');

      expect(
        wrapper.findAll('.vc-pane').map(pane => pane.find('.vc-title').text()),
      ).toEqual(['January 2024', 'March 2024']);

      await wrapper.findAll('.vc-pane')[0].find('.vc-next').trigger('click');
      expect(
        wrapper.findAll('.vc-pane').map(pane => pane.find('.vc-title').text()),
      ).toEqual(['February 2024', 'March 2024']);

      await wrapper.findAll('.vc-pane')[1].find('.vc-prev').trigger('click');
      expect(
        wrapper.findAll('.vc-pane').map(pane => pane.find('.vc-title').text()),
      ).toEqual(['January 2024', 'February 2024']);

      await wrapper.findAll('.vc-pane')[0].find('.vc-next').trigger('click');
      expect(
        wrapper.findAll('.vc-pane').map(pane => pane.find('.vc-title').text()),
      ).toEqual(['February 2024', 'March 2024']);
    });

    it('adjusts crossed panes across year boundaries and preserves their state on refresh', async () => {
      const wrapper = mount(Calendar, {
        props: {
          rows: 2,
          initialPage: { year: 2024, month: 1 },
          transition: 'none',
        },
      });

      await wrapper.vm.move({ year: 2025, month: 1 }, { position: 1 });
      expect(wrapper.findAll('.vc-title').map(title => title.text())).toEqual([
        'January 2025',
        'February 2025',
      ]);
      await wrapper.vm.moveBy(-2, { position: -1 });
      expect(
        wrapper.vm.pages.map(({ month, year }) => ({ month, year })),
      ).toEqual([
        { month: 11, year: 2024 },
        { month: 12, year: 2024 },
      ]);

      await wrapper.setProps({ locale: 'fr' });
      expect(
        wrapper.vm.pages.map(({ month, year }) => ({ month, year })),
      ).toEqual([
        { month: 11, year: 2024 },
        { month: 12, year: 2024 },
      ]);
      expect(wrapper.findAll('.vc-title').map(title => title.text())).toEqual([
        'novembre 2024',
        'décembre 2024',
      ]);
    });

    it('blocks a move when the other pane cannot follow within the date limits', async () => {
      const wrapper = mount(Calendar, {
        props: {
          rows: 2,
          initialPage: { year: 2024, month: 1 },
          minDate: new Date(2024, 0, 10),
          maxDate: new Date(2024, 2, 20),
          transition: 'none',
        },
      });
      const panes = wrapper.findAll('.vc-pane');
      expect(panes[0].get('.vc-prev').attributes('disabled')).toBeDefined();
      expect(panes[0].get('.vc-next').attributes('disabled')).toBeUndefined();
      expect(panes[1].get('.vc-prev').attributes('disabled')).toBeDefined();
      expect(panes[1].get('.vc-next').attributes('disabled')).toBeUndefined();

      expect(await wrapper.vm.moveBy(-1, { position: 2 })).toBe(false);
      await panes[0].get('.vc-next').trigger('click');
      expect(wrapper.findAll('.vc-title').map(title => title.text())).toEqual([
        'February 2024',
        'March 2024',
      ]);
      expect(wrapper.findAll('.vc-next:disabled')).toHaveLength(2);

      expect(await wrapper.vm.moveBy(1, { position: 1 })).toBe(false);
      expect(wrapper.findAll('.vc-title').map(title => title.text())).toEqual([
        'February 2024',
        'March 2024',
      ]);
    });

    it('keeps distinct panes and disables the neighboring month for a one-month date window', () => {
      const wrapper = mount(Calendar, {
        props: {
          rows: 2,
          minDate: new Date(2024, 0, 10),
          maxDate: new Date(2024, 0, 20),
          initialPage: { year: 2024, month: 1 },
        },
      });
      expect(wrapper.findAll('.vc-title').map(title => title.text())).toEqual([
        'December 2023',
        'January 2024',
      ]);
      expect(wrapper.findAll('.vc-arrow:disabled')).toHaveLength(4);
      expect(
        wrapper.findAll('.vc-pane')[0].findAll('.in-month .vc-disabled'),
      ).toHaveLength(31);
    });

    it('renders attributes and disabled dates after the other pane follows', async () => {
      const wrapper = mount(Calendar, {
        props: {
          rows: 2,
          initialPage: { year: 2024, month: 1 },
          transition: 'none',
          disabledDates: [new Date(2024, 6, 10)],
          attributes: [
            { key: 'marked', dot: true, dates: [new Date(2024, 5, 15)] },
          ],
        },
      });
      await wrapper.vm.move({ year: 2024, month: 6 });

      const panes = wrapper.findAll('.vc-pane');
      expect(panes[0].find('.id-2024-06-15 .vc-dot').exists()).toBe(true);
      expect(panes[1].find('.id-2024-07-10 .vc-disabled').exists()).toBe(true);
    });

    it('renders repeating attributes once for dates visible in both panes', async () => {
      const wrapper = mount(Calendar, {
        props: {
          rows: 2,
          initialPage: { year: 2024, month: 1 },
          transition: 'none',
          attributes: [
            {
              key: 'repeating',
              dot: true,
              dates: [{ repeat: { weekdays: [2] } }],
            },
          ],
        },
      });
      await wrapper.vm.move({ year: 2024, month: 2 }, { position: 1 });

      for (const pane of wrapper.findAll('.vc-pane')) {
        expect(pane.findAll('.id-2024-02-26 .vc-dot')).toHaveLength(1);
      }
    });

    it('preserves the shared header for non-period layouts', () => {
      const wrapper = mount(Calendar, {
        props: { initialPage: { year: 2024, month: 1 } },
      });

      expect(wrapper.find('.vc-pane-header-wrapper').exists()).toBe(true);
      expect(wrapper.findAll('.vc-pane .vc-arrow')).toHaveLength(0);
    });

    it('refreshes page coordinates when an equal-sized layout changes', async () => {
      const wrapper = mount(Calendar, {
        props: {
          rows: 2,
          columns: 1,
          initialPage: { year: 2024, month: 1 },
        },
      });

      await wrapper.setProps({ rows: 1, columns: 2 });

      expect(wrapper.find('.vc-pane-header-wrapper').exists()).toBe(true);
      expect(wrapper.findAll('.vc-pane')[1].classes()).toContain('column-2');
      expect(wrapper.findAll('.vc-pane .vc-arrow')).toHaveLength(0);
    });

    it('balances trimmed week rows across both period panes', async () => {
      const wrapper = mount(Calendar, {
        props: {
          rows: 2,
          trimWeeks: true,
          initialPage: { year: 2020, month: 8 },
          transition: 'none',
        },
      });

      const weekCounts = () =>
        wrapper
          .findAll('.vc-pane')
          .map(pane => pane.findAll('.vc-week').length);

      expect(weekCounts()).toEqual([6, 6]);

      await wrapper.vm.move({ year: 2024, month: 4 }, { transition: 'none' });

      expect(weekCounts()).toEqual([5, 5]);
    });
  });

  describe(':adjacent month dates', () => {
    it('renders leading and trailing dates using the configured week start', () => {
      const wrapper = mount(Calendar, {
        props: {
          initialPage: { year: 2024, month: 10 },
          firstDayOfWeek: 2,
          trimWeeks: true,
        },
      });

      const previousMonthDay = wrapper.get('.vc-day.id-2024-09-30');
      const nextMonthDay = wrapper.get('.vc-day.id-2024-11-01');

      expect(previousMonthDay.classes()).toContain('in-prev-month');
      expect(previousMonthDay.get('.vc-day-content').text()).toBe('30');
      expect(nextMonthDay.classes()).toContain('in-next-month');
      expect(nextMonthDay.get('.vc-day-content').text()).toBe('1');
    });

    it('emits clicks for adjacent dates without moving the visible page', async () => {
      const wrapper = mount(Calendar, {
        props: {
          initialPage: { year: 2024, month: 10 },
          firstDayOfWeek: 2,
          trimWeeks: true,
          transition: 'none',
        },
      });
      const previousMonthContent = wrapper.get(
        '.vc-day.id-2024-09-30 .vc-day-content',
      );
      const nextMonthContent = wrapper.get(
        '.vc-day.id-2024-11-01 .vc-day-content',
      );

      expect(previousMonthContent.classes()).not.toContain('vc-disabled');
      expect(previousMonthContent.attributes('tabindex')).toBe('-1');

      await previousMonthContent.trigger('click');
      await nextMonthContent.trigger('click');

      expect(
        wrapper.emitted('dayclick')?.map(([day]) => (day as CalendarDay).id),
      ).toEqual(['2024-09-30', '2024-11-01']);
      expect(wrapper.get('.vc-title').text()).toBe('October 2024');
    });

    it('emits clicks from both copies of a date in a multi-pane layout', async () => {
      const wrapper = mount(Calendar, {
        props: {
          rows: 2,
          initialPage: { year: 2024, month: 1 },
          transition: 'none',
        },
      });
      const panes = wrapper.findAll('.vc-pane');

      await panes[0]
        .get('.vc-day.id-2024-02-01 .vc-day-content')
        .trigger('click');
      await panes[1]
        .get('.vc-day.id-2024-02-01 .vc-day-content')
        .trigger('click');

      expect(
        wrapper.emitted('dayclick')?.map(([day]) => (day as CalendarDay).id),
      ).toEqual(['2024-02-01', '2024-02-01']);
      expect(panes.map(pane => pane.get('.vc-title').text())).toEqual([
        'January 2024',
        'February 2024',
      ]);
    });
  });
});
