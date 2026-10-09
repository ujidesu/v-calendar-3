<template>
  <main>
    <button id="outside" type="button">Outside</button>

    <DatePicker
      id="interaction-calendar"
      v-model="selectedDate"
      :initial-page="initialPage"
    />
    <output id="selected-date">{{ selectedDateLabel }}</output>

    <DatePicker
      id="variable-calendar"
      v-model="styledDate"
      mode="dateTime"
      :initial-page="initialPage"
      style="
        --vc-day-content-width: 31px;
        --vc-day-content-height: 31px;
        --vc-day-content-outside-month-opacity: 0.35;
        --vc-header-margin-top: 0px;
        --vc-pane-min-width: 220px;
        --vc-time-picker-flex-direction: row;
        --vc-time-select-group-icon-display: none;
        --vc-time-select-bg: rgb(1, 2, 3);
        --vc-select-width: 22px;
      "
    />

    <Calendar
      id="period-calendar"
      :rows="2"
      :initial-page="initialPage"
      transition="none"
    />
    <Calendar
      id="balanced-period-calendar"
      :rows="2"
      trim-weeks
      :initial-page="{ year: 2020, month: 8 }"
      transition="none"
      style="
        --vc-pane-min-width: 190px;
        --vc-pane-max-width: 190px;
        --vc-weeks-min-width: 190px;
        --vc-weeks-max-width: 190px;
        --vc-header-title-font-size: 18px;
        --vc-header-padding: 0 10px;
      "
    />
    <DatePicker
      id="range-period-calendar"
      v-model.range="selectedRange"
      :rows="2"
      :initial-page="initialPage"
      transition="none"
    />
    <output id="selected-range">{{ selectedRangeLabel }}</output>
    <DatePicker
      id="range-opening-calendar"
      v-model.range="openingRange"
      :rows="2"
      :masks="{ input: 'DD.MM.YY' }"
      :input-debounce="0"
      :popover="{ visibility: 'click', hideDelay: 0 }"
      style="
        --vc-pane-min-width: 180px;
        --vc-pane-max-width: 180px;
        --vc-weeks-min-width: 180px;
      "
    >
      <template #default="{ inputValue, inputEvents }">
        <button
          id="range-opening-trigger"
          type="button"
          v-on="inputEvents.start"
        >
          {{ inputValue.start }} ~ {{ inputValue.end }}
        </button>
        <input
          id="range-native-end-input"
          :value="inputValue.end"
          v-on="inputEvents.end"
        />
      </template>
      <template #footer>
        <input
          id="range-end-input"
          type="date"
          :value="openingRangeEndInput"
          @input="updateOpeningRangeEnd"
        />
      </template>
    </DatePicker>
    <button
      id="replace-opening-range"
      @click="
        openingRange = {
          start: new Date(2028, 5, 10),
          end: new Date(2029, 2, 20),
        }
      "
    >
      Replace range
    </button>
    <DatePicker
      id="combined-range-calendar"
      ref="combinedDatePicker"
      v-model.range="combinedRange"
      :rows="2"
      :initial-page="initialPage"
      :masks="{ input: 'DD.MM.YY' }"
      :popover="{ visibility: 'focus', teleport: true }"
      rules="auto"
      locale="ru-RU"
      style="
        --vc-pane-min-width: 180px;
        --vc-pane-max-width: 180px;
        --vc-weeks-min-width: 180px;
      "
    >
      <template #default="{ inputValue, inputEvents }">
        <input
          id="combined-range-input"
          :value="`${inputValue.start} ~ ${inputValue.end}`"
          @input="updateCombinedRange"
          v-on="{
            keyup: inputEvents.start.keyup,
            focusin: inputEvents.start.focusin,
            focusout: inputEvents.start.focusout,
          }"
        />
      </template>
    </DatePicker>
    <Calendar
      id="animated-period-calendar"
      ref="animatedCalendar"
      :rows="2"
      :initial-page="initialPage"
      transition="slide-h"
    />
    <button id="move-both-panes" @click="moveBothPanes">Move both panes</button>
    <output id="moves-complete">{{ movesComplete }}</output>

    <Calendar id="explicit-light" :is-dark="false" />
    <Calendar id="explicit-dark" :is-dark="true" />
    <Calendar v-if="showAutomatic" id="automatic" is-dark="system" />
    <button id="toggle-automatic" @click="showAutomatic = !showAutomatic">
      Toggle automatic
    </button>

    <section id="multiple-calendars">
      <Calendar id="instance-light" :is-dark="false" />
      <Calendar id="instance-dark" :is-dark="true" />
    </section>

    <button
      v-if="showClickTrigger"
      id="click-trigger"
      v-popover="clickPopover"
      type="button"
    >
      Click popover
    </button>
    <Popover id="click-popover">
      <span id="click-popover-content">Click content</span>
    </Popover>
    <button id="remove-click-trigger" @click="showClickTrigger = false">
      Remove trigger
    </button>

    <button id="focus-trigger" v-popover="focusPopover" type="button">
      Focus popover
    </button>
    <Popover id="focus-popover">
      <span id="focus-popover-content">Focus content</span>
    </Popover>

    <section
      id="teleport-clipping-parent"
      style="position: relative; width: 240px; height: 40px; overflow: hidden"
    >
      <DatePicker
        v-if="showTeleportedPicker"
        v-model="teleportedDate"
        :initial-page="initialPage"
        :popover="teleportedPopover"
      >
        <template #default="{ inputValue, inputEvents }">
          <button id="teleport-trigger" type="button" v-on="inputEvents">
            {{ inputValue || 'Open teleported date picker' }}
          </button>
        </template>
      </DatePicker>
    </section>
    <button id="toggle-teleported-picker" @click="showTeleportedPicker = false">
      Unmount teleported date picker
    </button>

    <button id="toggle-lifecycle" @click="showLifecycle = !showLifecycle">
      Toggle lifecycle
    </button>
    <Calendar v-if="showLifecycle" id="lifecycle-calendar" />

    <iframe ref="iframeRef" id="theme-frame" title="Theme frame" />
    <button id="unmount-frame" @click="unmountFrame">Unmount frame</button>
  </main>
</template>

<script setup lang="ts">
import {
  type App,
  createApp,
  defineComponent,
  h,
  computed,
  onMounted,
  onUnmounted,
  ref,
} from 'vue';
import Calendar from '../../src/components/Calendar/Calendar.vue';
import DatePicker from '../../src/components/DatePicker/DatePicker.vue';
import Popover from '../../src/components/Popover/Popover.vue';
import { popoverDirective as vPopover } from '../../src/utils/popovers';

const initialPage = { year: 2024, month: 1 };
const selectedDate = ref<Date | null>(null);
const styledDate = ref<Date | null>(new Date(2024, 0, 15, 12));
const selectedRange = ref<{ start: Date; end: Date } | null>(null);
const openingRange = ref({
  start: new Date(2026, 8, 7),
  end: new Date(2027, 11, 3),
});
const combinedDatePicker = ref<InstanceType<typeof DatePicker>>();
const combinedRange = ref({
  start: new Date(2026, 8, 7),
  end: new Date(2026, 9, 30),
});
function updateCombinedRange(event: Event) {
  const input = event.currentTarget as HTMLInputElement;
  const digits = input.value.replace(/\D/g, '').slice(0, 12);
  if (digits.length !== 12) return;
  const format = (value: string) =>
    `${value.slice(0, 2)}.${value.slice(2, 4)}.${value.slice(4, 6)}`;
  void combinedDatePicker.value?.updateValue(
    {
      start: format(digits.slice(0, 6)),
      end: format(digits.slice(6)),
    },
    {
      config: { type: 'string', mask: 'DD.MM.YY' },
      patch: 'date',
      formatInput: true,
      hidePopover: false,
      moveToValue: true,
    },
  );
}
const openingRangeEndInput = computed(() => {
  const date = openingRange.value.end;
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
});
function updateOpeningRangeEnd(event: Event) {
  const input = event.target as HTMLInputElement;
  if (!input.value) return;
  const [year, month, day] = input.value.split('-').map(Number);
  openingRange.value.end = new Date(year, month - 1, day);
}
const selectedRangeLabel = computed(() => {
  if (!selectedRange.value) return '';
  return [selectedRange.value.start, selectedRange.value.end]
    .map(
      date =>
        `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`,
    )
    .join(' / ');
});
const animatedCalendar = ref<InstanceType<typeof Calendar>>();
const movesComplete = ref(false);
async function moveBothPanes() {
  await Promise.all([
    animatedCalendar.value!.moveBy(1, { position: 1 }),
    animatedCalendar.value!.moveBy(1, { position: 2 }),
  ]);
  movesComplete.value = true;
}
const selectedDateLabel = computed(() => {
  if (!selectedDate.value) return '';
  const year = selectedDate.value.getFullYear();
  const month = String(selectedDate.value.getMonth() + 1).padStart(2, '0');
  const day = String(selectedDate.value.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
});
const showAutomatic = ref(true);
const showClickTrigger = ref(true);
const showLifecycle = ref(false);
const showTeleportedPicker = ref(true);
const teleportedDate = ref<Date | null>(null);
const iframeRef = ref<HTMLIFrameElement>();
let iframeApp: App<Element> | null = null;

const clickPopover = {
  id: 'click-popover',
  visibility: 'click' as const,
  hideDelay: 0,
};
const focusPopover = {
  id: 'focus-popover',
  visibility: 'focus' as const,
  hideDelay: 0,
};
const teleportedPopover = {
  visibility: 'hover-focus' as const,
  hideDelay: 0,
  teleport: true,
};

function asVNodeListeners(handlers: Record<string, unknown>) {
  return Object.fromEntries(
    Object.entries(handlers).map(([event, handler]) => [
      `on${event.charAt(0).toUpperCase()}${event.slice(1)}`,
      handler,
    ]),
  );
}

function unmountFrame() {
  iframeApp?.unmount();
  iframeApp = null;
}

onMounted(() => {
  const ownerDocument = iframeRef.value?.contentDocument;
  if (!ownerDocument) return;
  ownerDocument.documentElement.dataset.bsTheme = 'light';
  ownerDocument.documentElement.style.colorScheme = 'light';
  const host = ownerDocument.createElement('div');
  host.id = 'iframe-host';
  ownerDocument.body.append(host);
  iframeApp = createApp(
    defineComponent({
      render: () =>
        h('div', [
          h(Calendar, {
            id: 'iframe-calendar',
            isDark: 'system',
            initialPage,
          }),
          h(
            DatePicker,
            {
              initialPage,
              popover: {
                visibility: 'hover-focus',
                hideDelay: 0,
                teleport: true,
              },
            },
            {
              default: ({
                inputEvents,
              }: {
                inputEvents: Record<string, unknown>;
              }) =>
                h(
                  'button',
                  {
                    id: 'iframe-date-trigger',
                    type: 'button',
                    ...asVNodeListeners(inputEvents),
                  },
                  'Open iframe date picker',
                ),
            },
          ),
        ]),
    }),
  );
  iframeApp.mount(host);
});

onUnmounted(unmountFrame);
</script>
