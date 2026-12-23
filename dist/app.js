(() => {
  // src/shared/dom.js
  var byId = (id) => document.getElementById(id);
  function createSvg(tag, attributes = {}, text = "") {
    const element2 = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (const [name, value] of Object.entries(attributes)) element2.setAttribute(name, value);
    element2.textContent = text;
    return element2;
  }

  // src/shared/drawings.js
  var copies = 0;
  function copyDrawing(source, colours = []) {
    copies += 1;
    let markup2 = source.outerHTML.replace(/(\bid="|url\(#)([\w-]+?)(?:--\d+)?(?=["&)])/g, `$1$2--${copies}`);
    for (const [from, to] of colours) markup2 = markup2.replaceAll(from, to);
    const holder = document.createElement("div");
    holder.innerHTML = markup2;
    return holder.firstElementChild;
  }
  var findDrawing = (kind, name) => byId(`drawing-${kind}-${name}`);
  function drawing(kind, name, fallback) {
    const template = findDrawing(kind, name) || findDrawing(kind, fallback);
    return template && copyDrawing(template.content.firstElementChild);
  }

  // src/shared/preview.js
  var PREVIEW_PREFIX = "catnap-preview:";
  function openedByOurAdmin() {
    if (window.parent === window) return false;
    if (window.location.protocol === "file:") return true;
    try {
      return window.parent.location.origin === window.location.origin;
    } catch {
      return false;
    }
  }
  function readPreview() {
    if (!window.name.startsWith(PREVIEW_PREFIX) || !openedByOurAdmin()) return null;
    try {
      return JSON.parse(window.name.slice(PREVIEW_PREFIX.length));
    } catch {
      return null;
    }
  }
  var previewContent = readPreview();

  // src/shared/storage.js
  var previewMemory = /* @__PURE__ */ new Map();
  function readStored(key) {
    if (previewContent) return previewMemory.get(key) ?? null;
    try {
      return JSON.parse(localStorage.getItem(key));
    } catch {
      return null;
    }
  }
  function store(key, value) {
    if (previewContent) {
      previewMemory.set(key, structuredClone(value));
      return true;
    }
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch {
      return false;
    }
  }

  // src/shared/content.js
  var DEMO_CONTENT_KEY = "catnap-content";
  var element = byId("content");
  var hasServer = element.dataset.source === "server";
  var allowsTestAccounts = !hasServer || element.dataset.testAccounts === "true";
  var pageContent = JSON.parse(element.textContent);
  function readDemoContent() {
    const saved = readStored(DEMO_CONTENT_KEY);
    const complete = saved && saved.v === 1 && saved.shop && saved.menu && saved.goods && saved.cats;
    return complete ? saved : null;
  }

  // src/shop/scripts/content.js
  var content = previewContent || !hasServer && readDemoContent() || pageContent;
  var shop = content.shop;
  var dishes = content.menu.filter((dish) => dish.show);
  var products = content.goods.filter((product) => product.show);
  var cats = content.cats;
  var previewItemId = content.at;
  var SAFE_PICTURE = /^(uploads\/[a-f0-9]{32}\.(webp|png|jpg)|data:image\/(png|jpeg|webp);base64,[\w+/=]+)$/;
  var safePicture = (url) => SAFE_PICTURE.test(url || "") ? url : "";
  var deliveryFee = (itemsTotal) => !shop.fee || shop.freeFrom && itemsTotal >= shop.freeFrom ? 0 : shop.fee;

  // src/shop/scripts/pictures.js
  var PRODUCT_COLOURS = {
    Blue: [
      ["#b9cbb0", "#b5cfe2"],
      ["#8fa885", "#86a9c4"],
      ["#4d6345", "#3f5f78"]
    ],
    Pink: [
      ["#b9cbb0", "#f0c4c1"],
      ["#8fa885", "#d79a96"],
      ["#4d6345", "#86504d"]
    ]
  };
  function framedPhoto(url, { view: view7, x = 0, y = 0, width, height, corner = 0, className = "" }) {
    const box = { x, y, width, height };
    const picture2 = createSvg("svg", {
      viewBox: `0 0 ${view7[0]} ${view7[1]}`,
      "aria-hidden": "true",
      class: className
    });
    const clip = createSvg("clipPath", { id: "photo" });
    clip.append(createSvg("rect", { ...box, rx: corner }));
    picture2.append(
      clip,
      createSvg("image", {
        href: url,
        ...box,
        preserveAspectRatio: "xMidYMid slice",
        "clip-path": "url(#photo)"
      })
    );
    return copyDrawing(picture2);
  }
  function itemPicture(item, kind, fallback) {
    const url = safePicture(item.image);
    return url ? framedPhoto(url, { view: [200, 236], x: 24, y: 46, width: 152, height: 180, corner: 14 }) : drawing(kind, item.art, fallback);
  }
  var dishPicture = (dish) => itemPicture(dish, "menu", "latte");
  var productPicture = (product, options = []) => copyDrawing(itemPicture(product, "goods", "mug"), PRODUCT_COLOURS[options[0]]);
  function catFace(cat) {
    const url = safePicture(cat.image);
    return url ? framedPhoto(url, { view: [48, 44], x: 4, y: 2, width: 40, height: 40, corner: 20 }) : drawing("faces", cat.art, "Miso");
  }
  function catPortrait(cat) {
    const url = safePicture(cat.image);
    if (!url) return drawing("cats", cat.art, "Miso");
    return framedPhoto(url, {
      view: [220, 104],
      x: 58,
      width: 104,
      height: 104,
      corner: 14,
      className: "cat-portrait"
    });
  }
  function albumPicture(cat, url, index) {
    return safePicture(url) ? framedPhoto(url, { view: [200, 200], width: 200, height: 200 }) : drawing("photos", `${cat.art}-${index}`, `Miso-${index}`);
  }

  // src/app/scripts/html.js
  var Markup = class {
    constructor(text) {
      this.text = text;
    }
    toString() {
      return this.text;
    }
  };
  var ENTITIES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
  var escapeText = (text) => text.replace(/[&<>"']/g, (sign) => ENTITIES[sign]);
  function show(value) {
    if (value === null || value === void 0 || value === true || value === false) return "";
    if (Array.isArray(value)) return value.map(show).join("");
    return value instanceof Markup ? value.text : escapeText(String(value));
  }
  var html = (parts, ...values) => new Markup(parts.reduce((text, part, index) => text + show(values[index - 1]) + part));
  var trusted = (text) => new Markup(text);

  // src/app/scripts/art.js
  var markup = (element2) => trusted(element2 ? element2.outerHTML : "");
  var art = (kind, name) => markup(drawing(kind, name));
  var itemArt = (item, chosen = {}) => markup(item.kind === "product" ? productPicture(item, [chosen.choice]) : dishPicture(item));
  var faceArt = (cat) => markup(catFace(cat));
  var albumArt = (cat, index) => markup(albumPicture(cat, cat.photos[index]?.image, index));
  var lyingCat = (cat, { awake = false } = {}) => html`<span class="lying${awake ? " awake" : ""}">${markup(catPortrait(cat))}</span>`;
  var ICONS = {
    home: '<path d="M3 11.500C3 9 5 8 6.500 8V6.500q0-2 2-2h9q2 0 2 2V8C21 8 23 9 23 11.500V19H3ZM6.500 8q2 1 2 4v1.500h9V12q0-3 2-4M6 19v2M20 19v2"/>',
    order: '<path d="M5 9h13v8q0 4-4 4H9q-4 0-4-4ZM18 11h2.500q2 0 2 2.500T20 16h-2M9 6q-1.500-1.500 0-3M14 6q-1.500-1.500 0-3"/>',
    cats: '<path d="M4 12L5.500 3.500l4.500 3q3-.7 6 0l4.500-3L22 12q1 8-4 9.800-5 2.200-10 0Q3 20 4 12ZM8.500 13.500q1.500 2 3 0M14.500 13.500q1.500 2 3 0"/>',
    card: '<rect x="3" y="6" width="20" height="14" rx="3"/><path d="M7 11h6M7 15h4M16 15.500q0-2 1.700-2t1.700 2-1.700 1.500T16 15.500Z"/>',
    plus: '<path d="M13 6.500v13M6.500 13h13"/>',
    minus: '<path d="M6.500 13h13"/>',
    close: '<path d="M7 7l12 12M19 7L7 19"/>',
    back: '<path d="M16 5.500L8.500 13l7.500 7.500"/>',
    tick: '<path d="M6 13.500l4.500 4.500L20 8"/>',
    camera: '<path d="M3 9q0-1.500 1.500-1.500H8.500l1.700-2.500h5.600l1.700 2.500h4Q23 7.500 23 9v10q0 1.500-1.500 1.500h-17Q3 20.500 3 19Z"/><circle cx="13" cy="14" r="4"/>'
  };
  var icon = (name) => html`<svg class="icon" viewBox="0 0 26 26" aria-hidden="true">${trusted(ICONS[name])}</svg>`;

  // src/app/rules.json
  var rules_default = {
    levels: [
      {
        id: "blink",
        name: "Blink",
        from: 0,
        why: "A slow blink means a cat likes you."
      },
      {
        id: "purr",
        name: "Purr",
        from: 150,
        freeDeliveryFrom: 25,
        largeDay: 2,
        why: "They purr when you sit down."
      },
      {
        id: "lap",
        name: "Lap",
        from: 400,
        freeDeliveryFrom: 15,
        largeDay: 2,
        monthlyDrink: true,
        earlySeason: true,
        why: "Your lap is now a bed."
      }
    ],
    napHour: {
      from: 14,
      to: 16,
      percent: 15
    },
    minutes: {
      dinein: 8,
      takeaway: 10,
      delivery: 30
    },
    hours: {
      open: 8,
      close: 20
    },
    dineInOnly: ["snow"],
    choices: {
      size: {
        title: "Size",
        items: [
          ["Regular", 0],
          ["Large", 1]
        ]
      },
      milk: {
        title: "Milk",
        items: [
          ["Whole milk", 0],
          ["Oat milk", 0.6]
        ]
      },
      sugar: {
        title: "Sweetness",
        items: [
          ["As we make it", 0],
          ["Less sweet", 0]
        ]
      },
      ice: {
        title: "Ice",
        items: [
          ["Normal ice", 0],
          ["Less ice", 0]
        ]
      }
    },
    tasks: {
      Miso: [
        {
          id: "photo",
          title: "A photo on the window sill",
          off: 1
        },
        {
          id: "cat",
          title: "If he sits down to watch the birds with you",
          free: "croissant",
          done: "sat beside you"
        }
      ],
      Peach: [
        {
          id: "photo",
          title: "A photo of a nap",
          off: 1
        },
        {
          id: "cat",
          title: "If he falls asleep on your lap",
          free: "drink",
          done: "slept on your lap"
        }
      ],
      Clover: [
        {
          id: "photo",
          title: "A photo at the front desk",
          off: 1
        },
        {
          id: "cat",
          title: "If she licks your hand",
          free: "plate",
          done: "licked your hand"
        }
      ],
      Ash: [
        {
          id: "photo",
          title: "A photo in a box",
          off: 1
        },
        {
          id: "cat",
          title: "If he sits down beside your bag",
          free: "croissant",
          done: "sat beside your bag"
        }
      ],
      Sugar: [
        {
          id: "photo",
          title: "A photo from your seat",
          off: 1
        },
        {
          id: "cat",
          title: "If she comes and sleeps beside you",
          free: "drink",
          done: "slept beside you"
        }
      ],
      Bean: [
        {
          id: "photo",
          title: "A photo near the mugs",
          off: 1
        },
        {
          id: "cat",
          title: "If he licks your hand",
          free: "plate",
          done: "licked your hand"
        }
      ]
    },
    allPhotos: {
      free: "cake"
    },
    offFrom: 5,
    freeDrinkUpTo: 7,
    voucherDaysAtLeast: 30
  };

  // src/app/scripts/rules/days.js
  var DAY_NAMES = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
  var SEASONS = ["winter", "spring", "summer", "autumn"];
  var MINUTE = 6e4;
  var DAY = 24 * 60 * MINUTE;
  var addDays = (time, days) => {
    const date = new Date(time);
    date.setDate(date.getDate() + days);
    return date.getTime();
  };
  var startOfDay = (time) => new Date(time).setHours(0, 0, 0, 0);
  function seasonKey(time) {
    const date = new Date(time);
    const month2 = date.getMonth();
    return `${date.getFullYear() + (month2 === 11 ? 1 : 0)}-${SEASONS[Math.floor((month2 + 1) % 12 / 3)]}`;
  }
  function seasonEnds(time) {
    const date = new Date(time);
    const next = (Math.floor((date.getMonth() + 1) / 3) + 1) * 3 - 1;
    return new Date(date.getFullYear(), next, 1).getTime();
  }
  function daysIn(text) {
    const found = [...text.toLowerCase().matchAll(/(sun|mon|tue|wed|thu|fri|sat)[a-z]*/g)].map(
      (match) => DAY_NAMES.findIndex((name) => name.startsWith(match[1]))
    );
    if (/every ?day|daily/i.test(text)) return [0, 1, 2, 3, 4, 5, 6];
    if (found.length !== 2 || !/\bto\b|–|-/.test(text)) return found;
    const [first, last] = found;
    return Array.from({ length: (last - first + 7) % 7 + 1 }, (_, i) => (first + i) % 7);
  }
  function clockTimes(text) {
    return [...text.toLowerCase().matchAll(/(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm)?/g)].map(
      ([, hour, minute = "0", half]) => ((half ? Number(hour) % 12 : Number(hour)) + (half === "pm" ? 12 : 0)) * 60 + Number(minute)
    );
  }
  function hoursOn(time, rows) {
    const day = new Date(time).getDay();
    const readable = rows.map(([days, hours]) => ({ days: daysIn(days), times: clockTimes(hours) }));
    if (!readable.some(({ days, times }) => days.length && times.length === 2)) {
      return { open: rules_default.hours.open * 60, close: rules_default.hours.close * 60 };
    }
    const row = readable.find(({ days }) => days.includes(day));
    if (!row || row.times.length !== 2) return null;
    const [open, close] = row.times;
    return { open, close: close <= open ? close + 24 * 60 : close };
  }
  function openingAt(time, rows) {
    for (let days = 0; days <= 7; days++) {
      const day = startOfDay(addDays(time, days));
      const hours = hoursOn(day, rows);
      if (!hours) continue;
      const at = (minutes) => new Date(day).setMinutes(minutes);
      if (time < at(hours.open)) return { open: false, next: at(hours.open) };
      if (time < at(hours.close)) return { open: true, until: at(hours.close) };
    }
    return { open: false, next: null };
  }
  function kitchenAt(time, rows, minutes) {
    const now2 = openingAt(time, rows);
    return now2.open ? openingAt(time + minutes * MINUTE, rows) : now2;
  }
  function collectTimes(time, rows) {
    const now2 = kitchenAt(time, rows, rules_default.minutes.takeaway);
    const from = now2.open ? time : now2.next;
    if (from === null) return [];
    const { open, until = null } = openingAt(from, rows);
    if (!open) return [];
    const step = 15 * MINUTE;
    const times = [];
    const first = Math.ceil((from + rules_default.minutes.takeaway * MINUTE) / step) * step;
    for (let at = first; at <= until - step; at += step) times.push(at);
    return times;
  }
  function isNapHour(time) {
    const hour = new Date(time).getHours();
    return hour >= rules_default.napHour.from && hour < rules_default.napHour.to;
  }

  // src/app/scripts/clock.js
  var SHIFT_KEY = "catnap-app-clock";
  var PRACTICE_TIME = { hour: 14, minute: 20 };
  var now = () => Date.now() + (readStored(SHIFT_KEY) || 0);
  var isPractising = () => Boolean(readStored(SHIFT_KEY));
  function moveToAfternoon() {
    const { hour, minute } = PRACTICE_TIME;
    store(SHIFT_KEY, new Date(startOfDay(Date.now())).setHours(hour, minute) - Date.now());
  }
  var backToRealTime = () => store(SHIFT_KEY, 0);
  var format = (options) => {
    const formatter = new Intl.DateTimeFormat("en-US", options);
    return (time) => formatter.format(time);
  };
  var clockFormat = format({ hour: "numeric", minute: "2-digit" });
  var clockTime = (time) => clockFormat(time).replace(":00", "").replace(/\s/, " ").toLowerCase();
  var dayFormat = format({ month: "long", day: "numeric" });
  var weekdayFormat = format({ weekday: "long" });
  var dayMonth = (time) => dayFormat(time).split(" ").reverse().join(" ");
  var daysBetween = (from, to) => Math.round((startOfDay(to) - startOfDay(from)) / 864e5);
  function dayWord(time) {
    const days = daysBetween(now(), time);
    if (days === 0) return "";
    return days === 1 ? "tomorrow" : weekdayFormat(time);
  }
  var whenText = (time) => `${clockTime(time)} ${dayWord(time)}`.trim();

  // src/app/scripts/rules/levels.js
  var LEVELS = rules_default.levels;
  var pawsOf = (orders, now2) => orders.filter((order2) => order2.at > addDays(now2, -365) && !order2.cancelled).reduce((sum, order2) => sum + order2.paws, 0);
  function levelFor(paws) {
    const index = LEVELS.findLastIndex((level2) => paws >= level2.from);
    const level = LEVELS[index];
    const next = LEVELS[index + 1] || null;
    return {
      level,
      next,
      missing: next ? next.from - paws : 0,
      share: next ? (paws - level.from) / (next.from - level.from) : 1
    };
  }
  function freeDeliveryFrom(level, shopLimit) {
    const limits = [level.freeDeliveryFrom, shopLimit].filter(Boolean);
    return limits.length ? Math.min(...limits) : 0;
  }
  var largeIsFree = (level, time) => level.largeDay === new Date(time).getDay();

  // src/shared/money.js
  var money = (amount) => "$" + (Number.isInteger(amount) ? amount : amount.toFixed(2));
  var exactMoney = (amount) => "$" + amount.toFixed(2);
  var roundToCents = (amount) => Math.round(amount * 100) / 100;

  // src/app/scripts/rules/vouchers.js
  var taskVoucherId = (catId, taskId, now2) => `${seasonKey(now2)}-${catId}-${taskId}`;
  var newVoucher = (id, from, gift, now2) => ({
    id,
    from,
    ...gift.off ? { off: gift.off } : { free: gift.free },
    ends: Math.max(seasonEnds(now2) - 1, addDays(now2, rules_default.voucherDaysAtLeast)),
    used: null
  });
  function giftsDue({ birthMonth, vouchers, joined }, level, now2) {
    const date = new Date(now2);
    const [year, month2] = [date.getFullYear(), date.getMonth()];
    const ends = new Date(year, month2 + 1, 1).getTime() - 1;
    const gifts = [];
    if (birthMonth === month2 + 1) gifts.push({ id: `birthday-${year}`, from: "Happy birthday" });
    if (level.monthlyDrink) gifts.push({ id: `month-${year}-${month2 + 1}`, from: "Your drink of the month" });
    return joined > now2 ? [] : gifts.filter(({ id }) => !vouchers.some((voucher) => voucher.id === id)).map((gift) => ({ ...gift, free: "drink", ends, used: null }));
  }
  var isUsable = (voucher, now2) => !voucher.used && voucher.ends > now2;
  function freeLine(voucher, lines) {
    const fits = lines.filter((line2) => voucher.free === "drink" ? line2.isDrink : line2.id === voucher.free);
    return fits.sort((a, b) => b.each - a.each)[0];
  }
  function voucherValue(voucher, lines, nameOf2, items) {
    if (voucher.off) {
      const missing = rules_default.offFrom - items;
      return missing > 0 ? { off: 0, problem: `Add ${money(roundToCents(missing))} more to use it` } : { off: voucher.off, problem: "" };
    }
    const line2 = freeLine(voucher, lines);
    if (!line2)
      return {
        off: 0,
        problem: `Add ${voucher.free === "drink" ? "a drink" : nameOf2(voucher.free)} to use it`
      };
    return { off: Math.min(line2.each, rules_default.freeDrinkUpTo), problem: "" };
  }

  // src/app/scripts/rules/prices.js
  function priceOfOne(item, chosen, { level, time }) {
    const extras = item.groups.reduce((sum, group2) => {
      const [, extra] = group2.items.find(([name]) => name === chosen[group2.id]) || group2.items[0];
      if (group2.id === "size" && item.isDrink && largeIsFree(level, time)) return sum;
      return sum + extra;
    }, 0);
    return roundToCents(item.price + extras);
  }
  function priceBasket({ lines, way: way2, time, level, voucher, shop: shop2, nameOf: nameOf2 }) {
    const priced = lines.map(({ item, chosen, quantity }) => ({
      id: item.id,
      isDrink: item.isDrink,
      each: priceOfOne(item, chosen, { level, time }),
      quantity
    }));
    const items = roundToCents(priced.reduce((sum, line2) => sum + line2.each * line2.quantity, 0));
    const napping = way2 === "dinein" && isNapHour(time);
    const napOf = ({ each, isDrink }) => napping && isDrink ? roundToCents(each * rules_default.napHour.percent / 100) : 0;
    const nap = roundToCents(priced.reduce((sum, line2) => sum + napOf(line2) * line2.quantity, 0));
    const afterNap = priced.map((line2) => ({ ...line2, each: roundToCents(line2.each - napOf(line2)) }));
    const { off, problem } = voucher ? voucherValue(voucher, afterNap, nameOf2, items) : { off: 0, problem: "" };
    const freeFrom = freeDeliveryFrom(level, shop2.freeFrom);
    const deliveryIsFree = !shop2.fee || freeFrom > 0 && items >= freeFrom;
    const fee = way2 !== "delivery" || !lines.length || deliveryIsFree ? 0 : shop2.fee;
    const goods = Math.max(0, roundToCents(items - nap - off));
    return {
      each: priced.map((line2) => line2.each),
      items,
      nap,
      voucher: roundToCents(items - nap - goods),
      voucherProblem: problem,
      fee,
      untilFreeDelivery: fee && freeFrom ? roundToCents(freeFrom - items) : 0,
      total: roundToCents(goods + fee),
      paws: Math.floor(goods)
    };
  }

  // src/shared/season.js
  var DECEMBER = 11;
  var SEASONS2 = ["winter", "spring", "summer", "autumn"];
  var month = () => (/* @__PURE__ */ new Date()).getMonth();
  var isDecember = () => month() === DECEMBER;
  function seasonNow(setting) {
    const isChristmas = setting === "christmas" || setting === "auto" && isDecember();
    if (isChristmas) return { isChristmas, season: "winter" };
    const byDate = SEASONS2[Math.floor((month() + 1) % 12 / 3)];
    return { isChristmas, season: setting === "auto" ? byDate : setting };
  }

  // src/app/scripts/data/catalog.js
  var SEASON_SECTIONS = ["winter", "spring", "summer", "autumn"];
  var group = (id) => ({ id, ...rules_default.choices[id] });
  function drinkGroups(dish) {
    const has = (words) => dish.contains.some(([, name]) => words.test(name));
    return [
      group("size"),
      has(/^(?!.*(coconut|condensed)).*\bmilk\b/i) && group("milk"),
      has(/syrup|honey|sugar|condensed/i) && group("sugar"),
      has(/^ice$/i) && group("ice")
    ].filter(Boolean);
  }
  function productGroups({ choice, extra, price }) {
    const groups = [];
    if (choice.items.length) {
      const items = choice.items.map(([name, itsPrice]) => [name, roundToCents(itsPrice - price)]);
      groups.push({ id: "choice", title: choice.title, items });
    }
    if (extra.items.length) {
      groups.push({ id: "extra", title: extra.title, items: extra.items.map((name) => [name, 0]) });
    }
    return groups;
  }
  var fromDish = (dish) => {
    const isDrink = dish.section !== "food";
    return {
      ...dish,
      kind: "dish",
      isDrink,
      groups: isDrink ? drinkGroups(dish) : [],
      dineInOnly: rules_default.dineInOnly.includes(dish.id)
    };
  };
  var fromProduct = (product) => ({
    ...product,
    kind: "product",
    isDrink: false,
    section: "goods",
    dineInOnly: false,
    groups: productGroups(product)
  });
  var all = [...dishes.map(fromDish), ...products.map(fromProduct)];
  var findItem = (id) => all.find((item) => item.id === id);
  var nameOf = (id) => findItem(id)?.name ?? id;
  var defaultChoices = (item) => Object.fromEntries(item.groups.map(({ id, items }) => [id, items[0][0]]));
  var choiceText = (item, chosen) => item.groups.filter(({ id, items }) => ["choice", "extra"].includes(id) || chosen[id] !== items[0][0]).map(({ id }) => chosen[id]).join(" · ");
  var seasonOn = (time) => SEASON_SECTIONS.includes(shop.season) || shop.season === "christmas" ? seasonNow(shop.season).season : SEASON_SECTIONS[Math.floor((new Date(time).getMonth() + 1) % 12 / 3)];
  function menuSections(level, now2) {
    const seasons = [seasonOn(now2)];
    const soon = seasonOn(addDays(now2, 7));
    if (level.earlySeason && !seasons.includes(soon)) seasons.push(soon);
    const items = (section2) => all.filter((item) => item.section === section2);
    return [
      ...seasons.map((id, index) => ({ id, name: seasonTitle(id, now2), early: index > 0, items: items(id) })),
      { id: "coffee", name: "Coffee", items: items("coffee") },
      { id: "tea", name: "Tea and others", items: items("tea") },
      { id: "food", name: "To eat", items: items("food") },
      { id: "goods", name: "For home", items: items("goods") }
    ].filter((section2) => section2.items.length);
  }
  function seasonTitle(id, now2) {
    const isChristmas = shop.season === "christmas" || shop.season === "auto" && new Date(now2).getMonth() === 11;
    return id === "winter" && isChristmas ? "Christmas" : id[0].toUpperCase() + id.slice(1);
  }
  var isOnSale = (id, level, now2) => menuSections(level, now2).some((section2) => section2.items.some((item) => item.id === id));

  // src/test-accounts.json
  var test_accounts_default = {
    member: { name: "Sam", email: "sam@example.com", favouriteCat: "Peach" },
    admin: { email: "admin@example.com", password: "sleepy-cats-2026" }
  };

  // src/shop/scripts/members/members.js
  var MEMBERS_KEY = "catnap-members-v2";
  var TEST_MEMBER = test_accounts_default.member;
  var isCard = (card3) => Boolean(card3) && typeof card3.name === "string" && Array.isArray(card3.usedVouchers);
  function readState() {
    const saved = readStored(MEMBERS_KEY);
    const cards = Object.entries(saved?.cards || {}).filter(([, card3]) => isCard(card3));
    const next = { cards: Object.fromEntries(cards), signedIn: saved?.signedIn };
    next.cards[TEST_MEMBER.email] ||= {
      name: TEST_MEMBER.name,
      favouriteCat: TEST_MEMBER.favouriteCat,
      usedVouchers: []
    };
    if (!Object.hasOwn(next.cards, next.signedIn)) next.signedIn = null;
    return next;
  }
  var state = readState();
  var save = () => store(MEMBERS_KEY, state);
  var reloadMembers = () => state = readState();
  var tidyEmail = (email) => email.trim().toLowerCase();
  var isMember = (email) => Object.hasOwn(state.cards, email);
  var signedInEmail = () => state.signedIn;
  var currentMember = () => state.cards[state.signedIn];
  function signIn(email) {
    state.signedIn = email;
    save();
  }
  function signOut() {
    state.signedIn = null;
    save();
  }
  function addMember(email, name, favouriteCat) {
    state.cards[email] = { name, favouriteCat, usedVouchers: [] };
    save();
  }

  // src/app/scripts/data/saved-records.js
  var isObject = (value) => typeof value === "object" && value !== null && !Array.isArray(value);
  var listOf = (value, isGood) => Array.isArray(value) ? value.filter((one) => isObject(one) && isGood(one)) : [];
  var isNumber = Number.isFinite;
  var isLine = ({ id, chosen, quantity }) => typeof id === "string" && isObject(chosen) && Number.isInteger(quantity) && quantity > 0;
  var isOrder = ({ id, at, way: way2, lines, total, paws }) => typeof id === "string" && ["dinein", "takeaway", "delivery"].includes(way2) && [at, total, paws].every(isNumber) && Array.isArray(lines) && lines.every((line2) => isObject(line2) && isLine(line2) && isNumber(line2.each));
  var isVoucher = ({ id, from, ends, off, free }) => [id, from].every((text) => typeof text === "string") && isNumber(ends) && Boolean(isNumber(off) || free);
  var sameTypes = (fresh, saved) => Object.fromEntries(
    Object.entries({ ...fresh, ...isObject(saved) && saved }).map(
      ([key, value]) => key in fresh && typeof value !== typeof fresh[key] ? [key, fresh[key]] : [key, value]
    )
  );
  function repaired(saved, fresh) {
    const place2 = sameTypes(fresh.place, saved.place);
    if (!["dinein", "takeaway", "delivery"].includes(place2.way)) place2.way = fresh.place.way;
    const done = Object.entries(isObject(saved.done) ? saved.done : {}).filter(([, time]) => isNumber(time));
    return {
      joined: isNumber(saved.joined) ? saved.joined : fresh.joined,
      birthMonth: isNumber(saved.birthMonth) ? saved.birthMonth : 0,
      orders: listOf(saved.orders, isOrder),
      vouchers: listOf(saved.vouchers, isVoucher),
      done: Object.fromEntries(done),
      place: place2,
      basket: {
        lines: listOf(saved.basket?.lines, isLine),
        voucher: typeof saved.basket?.voucher === "string" ? saved.basket.voucher : fresh.basket.voucher
      }
    };
  }
  function readRecords(key, newRecord2) {
    const saved = readStored(key)?.records;
    if (!isObject(saved)) return {};
    const good = Object.entries(saved).filter(([, record]) => isObject(record));
    return Object.fromEntries(good.map(([email, record]) => [email, repaired(record, newRecord2())]));
  }

  // src/app/scripts/data/sample-history.js
  var LATTE = {
    id: "latte",
    chosen: { size: "Regular", milk: "Oat milk" },
    quantity: 1,
    each: 5.1
  };
  var CROISSANT = { id: "croissant", chosen: {}, quantity: 1, each: 3.75 };
  var BEANS = { id: "beans", chosen: { choice: "500 g", extra: "Ground" }, quantity: 1, each: 26 };
  var visit = (now2, days, lines) => {
    const items = lines.reduce((sum, line2) => sum + line2.each * line2.quantity, 0);
    return {
      id: `sample-${days}`,
      at: addDays(now2, -days),
      way: "dinein",
      table: 7,
      lines,
      items,
      total: items,
      nap: 0,
      fee: 0,
      voucher: null,
      paws: Math.floor(items)
    };
  };
  function sampleHistory(now2) {
    const usual = [LATTE, CROISSANT];
    const orders = [
      ...[4, 11, 18, 27, 39, 52, 66, 81, 95, 120, 141].map((days) => visit(now2, days, usual)),
      ...[33, 74, 130].map((days) => visit(now2, days, [BEANS]))
    ].sort((a, b) => b.at - a.at);
    const voucher = (cat, task, from, gift, days) => newVoucher(taskVoucherId(cat, task, now2), from, gift, addDays(now2, -days));
    return {
      joined: addDays(now2, -170),
      birthMonth: 6,
      orders,
      vouchers: [
        voucher("Peach", "photo", "Peach’s photo", { off: 1 }, 11),
        voucher("Peach", "cat", "Peach slept on your lap", { free: "drink" }, 4),
        { ...voucher("Bean", "photo", "Bean’s photo", { off: 1 }, 18), used: orders[1].id }
      ],
      done: {
        [`${seasonKey(now2)}-Peach-photo`]: addDays(now2, -11),
        [`${seasonKey(now2)}-Peach-cat`]: addDays(now2, -4),
        [`${seasonKey(now2)}-Bean-photo`]: addDays(now2, -18)
      }
    };
  }

  // src/app/scripts/data/people.js
  var APP_KEY = "catnap-app-v1";
  var emptyBasket = () => ({ lines: [], voucher: "best" });
  var newRecord = () => ({
    joined: now(),
    birthMonth: 0,
    orders: [],
    vouchers: [],
    /** { '2027-winter-Miso-photo': time } */
    done: {},
    place: { way: "dinein", table: 0, tableDay: 0, collectAt: 0, street: "", phone: "", note: "" },
    basket: emptyBasket()
  });
  var records = readRecords(APP_KEY, newRecord);
  var guest = newRecord();
  var isGuest = () => !currentMember();
  function me() {
    if (isGuest()) return guest;
    const email = signedInEmail();
    if (!records[email]) {
      records[email] = newRecord();
      if (email === test_accounts_default.member.email) Object.assign(records[email], sampleHistory(now()));
    }
    return records[email];
  }
  var myCard = () => currentMember() || { name: "", favouriteCat: "" };
  var myPaws = () => pawsOf(me().orders, now());
  var myLevel = () => levelFor(myPaws());
  function change(update) {
    update(me());
    return isGuest() || store(APP_KEY, { records });
  }
  function forgetOldTable() {
    const { table, tableDay } = me().place;
    if (table && tableDay !== startOfDay(now())) change(({ place: place2 }) => place2.table = 0);
  }
  function enter(email) {
    const { basket: basket2, place: place2 } = guest;
    signIn(email);
    if (basket2.lines.length) {
      change((record) => {
        const isNew = ({ id, chosen }) => !basket2.lines.some(
          (line2) => line2.id === id && JSON.stringify(line2.chosen) === JSON.stringify(chosen)
        );
        record.basket.lines = [...basket2.lines, ...record.basket.lines.filter(isNew)];
        const address = place2.street ? {} : { street: record.place.street, phone: record.place.phone };
        record.place = { ...place2, ...address };
      });
    }
    guest = newRecord();
  }
  function join({ email, name, favouriteCat, birthMonth }) {
    addMember(email, name, favouriteCat);
    enter(email);
    return change((record) => record.birthMonth = birthMonth);
  }
  function leave() {
    signOut();
    guest = newRecord();
  }
  function reload() {
    reloadMembers();
    records = readRecords(APP_KEY, newRecord);
  }
  var clearBasket = (record) => record.basket = emptyBasket();

  // src/app/scripts/data/basket.js
  var MOST_OF_ONE = 20;
  var keyOf = ({ id, chosen }) => `${id}|${Object.values(chosen).join("|")}`;
  var travels = (line2) => me().place.way === "dinein" || !findItem(line2.id).dineInOnly;
  var onSale = (line2) => Boolean(findItem(line2.id)) && isOnSale(line2.id, myLevel().level, now());
  var basketLines = () => me().basket.lines.filter((line2) => onSale(line2) && travels(line2));
  var linesLeftHere = () => me().basket.lines.filter((line2) => onSale(line2) && !travels(line2));
  var countItems = () => basketLines().reduce((sum, line2) => sum + line2.quantity, 0);
  function addToBasket(id, chosen, quantity = 1) {
    let isFull = false;
    change(({ basket: basket2 }) => {
      const same = basket2.lines.find((line2) => keyOf(line2) === keyOf({ id, chosen }));
      const sum = (same?.quantity || 0) + quantity;
      isFull = sum > MOST_OF_ONE;
      if (same) same.quantity = Math.min(MOST_OF_ONE, sum);
      else basket2.lines.push({ id, chosen, quantity });
    });
    return !isFull;
  }
  var positionOf = (line2, lines) => lines.findIndex((other) => keyOf(other) === keyOf(line2));
  function replaceLine(line2, { chosen, quantity }) {
    change(({ basket: basket2 }) => {
      const at = positionOf(line2, basket2.lines);
      if (at < 0) {
        basket2.lines.push({ id: line2.id, chosen, quantity });
        return;
      }
      const same = basket2.lines.find(
        (other, index) => index !== at && keyOf(other) === keyOf({ id: line2.id, chosen })
      );
      if (same) {
        same.quantity = Math.min(MOST_OF_ONE, same.quantity + quantity);
        basket2.lines.splice(at, 1);
      } else basket2.lines[at] = { id: line2.id, chosen, quantity };
    });
  }
  function setQuantity(line2, quantity) {
    change(({ basket: basket2 }) => {
      const at = positionOf(line2, basket2.lines);
      if (at < 0) return;
      if (quantity < 1) basket2.lines.splice(at, 1);
      else basket2.lines[at].quantity = Math.min(MOST_OF_ONE, quantity);
    });
  }
  var kitchen = () => kitchenAt(now(), shop.hours, rules_default.minutes[me().place.way]);
  function madeAt() {
    const { way: way2, collectAt } = me().place;
    if (way2 !== "takeaway") return now();
    const times = collectTimes(now(), shop.hours);
    if (times.includes(collectAt)) return collectAt;
    return kitchen().open ? now() : times[0] ?? now();
  }
  var priceWith = (voucher, lines = basketLines()) => priceBasket({
    lines: lines.map((line2) => ({ ...line2, item: findItem(line2.id) })),
    way: me().place.way,
    time: madeAt(),
    level: myLevel().level,
    voucher,
    shop,
    nameOf
  });
  var usableVouchers = () => me().vouchers.filter((voucher) => isUsable(voucher, now()));
  var vouchersForBasket = () => usableVouchers().map((voucher) => {
    const sums = priceWith(voucher);
    return { voucher, off: sums.voucher, problem: sums.voucherProblem };
  }).sort((a, b) => b.off - a.off || a.voucher.ends - b.voucher.ends);
  function voucherInUse() {
    const { voucher: wanted } = me().basket;
    if (wanted === "none") return null;
    const list2 = vouchersForBasket().filter(({ off }) => off > 0);
    return (list2.find(({ voucher }) => voucher.id === wanted) || list2.find(({ voucher }) => voucher.off))?.voucher ?? null;
  }
  function chosenVoucherWaits() {
    const { voucher: wanted } = me().basket;
    return vouchersForBasket().find(({ voucher, off }) => voucher.id === wanted && !off) ?? null;
  }
  var basketSums = () => priceWith(voucherInUse());
  function costOf(lines) {
    const { items, nap } = priceWith(null, lines);
    return roundToCents(items - nap);
  }
  function cheaperWith() {
    const sums = basketSums();
    if (!sums.untilFreeDelivery) return null;
    const options = ["plate", "croissant", "cake", "toast"].map(findItem).filter((item) => item && item.price >= sums.untilFreeDelivery).map((item) => {
      const lines = [...basketLines(), { id: item.id, chosen: {}, quantity: 1 }];
      return { item, total: priceWith(voucherInUse(), lines).total };
    }).filter(({ total }) => total < sums.total).sort((a, b) => a.total - b.total);
    return options[0] ?? null;
  }

  // src/app/scripts/data/orders.js
  var SECOND = 1e3;
  var MINUTE2 = 60 * SECOND;
  var PRACTICE_STEPS = {
    dinein: { making: 12, done: 45 },
    takeaway: { making: 12, done: 45 },
    delivery: { making: 12, travelling: 35, done: 65 }
  };
  var isElsewhere = (street) => {
    const place2 = street.split(",").at(-1).trim().toLowerCase();
    return street.includes(",") && /^[^\d]{3,}$/.test(place2) && !place2.includes(shop.town.toLowerCase());
  };
  var isPhone = (text) => /^[\d\s+()./-]*$/.test(text) && text.replace(/\D/g, "").length >= 7;
  function orderProblem() {
    const { way: way2, table, street, phone } = me().place;
    const { open } = kitchen();
    if (way2 === "takeaway") return collectTimes(now(), shop.hours).length || open ? "" : "closed";
    if (!open) return "closed";
    if (way2 === "dinein") return table ? "" : "table";
    if (!street.trim()) return "street";
    if (!/\d/.test(street)) return "number";
    if (isElsewhere(street)) return "town";
    return !phone.trim() || isPhone(phone) ? "" : "phone";
  }
  function readyAt() {
    const { way: way2, collectAt } = me().place;
    if (way2 === "takeaway") {
      const times = collectTimes(now(), shop.hours);
      if (times.includes(collectAt)) return collectAt;
      if (!kitchen().open) return times[0];
    }
    return now() + rules_default.minutes[way2] * MINUTE2;
  }
  function placeOrder() {
    const sums = basketSums();
    const voucher = voucherInUse();
    const { way: way2, table, street, phone, note } = me().place;
    const time = now();
    const ready = readyAt();
    const order2 = {
      id: `${time}`,
      at: time,
      ready,
      /** The kitchen starts later when the order is for later. */
      starts: Math.max(time, ready - 2 * rules_default.minutes[way2] * MINUTE2),
      way: way2,
      ...way2 === "dinein" && { table },
      ...way2 === "delivery" && { street: street.trim(), phone, note },
      lines: basketLines().map((line2, index) => ({ ...line2, each: sums.each[index] })),
      items: sums.items,
      nap: sums.nap,
      voucher: voucher && { id: voucher.id, from: voucher.from, off: sums.voucher },
      fee: sums.fee,
      total: sums.total,
      paws: sums.paws
    };
    const left = linesLeftHere();
    const before = myLevel().level;
    const saved = change((record) => {
      record.orders.unshift(order2);
      if (voucher) record.vouchers.find(({ id }) => id === voucher.id).used = order2.id;
      clearBasket(record);
      record.basket.lines = left;
      record.place.note = "";
      record.place.collectAt = 0;
    });
    const after = myLevel().level;
    if (after !== before) change(() => order2.newLevel = after.id);
    return { order: order2, saved };
  }
  var findOrder = (id) => me().orders.find((order2) => order2.id === id);
  function stepOf(order2) {
    if (order2.cancelled) return "cancelled";
    if (!order2.starts) return "done";
    const seconds = (now() - order2.starts) / SECOND;
    const { making: making2, travelling = Infinity, done } = PRACTICE_STEPS[order2.way];
    if (seconds >= done) return "done";
    if (seconds >= travelling) return "travelling";
    return seconds >= making2 ? "making" : "received";
  }
  function secondsMaking(order2) {
    const { making: making2, travelling, done } = PRACTICE_STEPS[order2.way];
    return {
      passed: Math.max(0, (now() - order2.starts) / SECOND - making2),
      all: (travelling || done) - making2
    };
  }
  var openOrders = () => me().orders.filter((order2) => !["done", "cancelled"].includes(stepOf(order2)));
  function cancelOrder(order2) {
    if (stepOf(order2) !== "received") return false;
    change((record) => {
      order2.cancelled = true;
      const voucher = record.vouchers.find(({ used }) => used === order2.id);
      if (voucher) voucher.used = null;
    });
    return true;
  }
  function undoCancel(order2) {
    change((record) => {
      delete order2.cancelled;
      const voucher = record.vouchers.find(({ id }) => id === order2.voucher?.id);
      if (voucher) voucher.used = order2.id;
    });
  }
  var signature = (order2) => order2.lines.map((line2) => `${line2.id}|${Object.values(line2.chosen).join("|")}|${line2.quantity}`).sort().join("+");
  function usualOrder() {
    const recent = me().orders.filter((order2) => !order2.cancelled).slice(0, 12);
    if (!recent.length) return null;
    const counts = /* @__PURE__ */ new Map();
    for (const order2 of recent) counts.set(signature(order2), (counts.get(signature(order2)) || 0) + 1);
    const best = recent.toSorted((a, b) => counts.get(signature(b)) - counts.get(signature(a)))[0];
    const { level } = myLevel();
    const canHave = (line2) => findItem(line2.id) && isOnSale(line2.id, level, now());
    const lines = best.lines.filter(canHave).map(({ id, chosen, quantity }) => ({ id, chosen, quantity }));
    if (!lines.length) return null;
    return { lines, isUsual: counts.get(signature(best)) > 1, isShort: lines.length < best.lines.length };
  }

  // src/app/scripts/data/gifts.js
  function collectGifts() {
    if (isGuest()) return;
    const orders = me().orders.filter((order2) => stepOf(order2) !== "received");
    const gifts = giftsDue(me(), levelFor(pawsOf(orders, now())).level, now());
    if (gifts.length) change((record) => record.vouchers.push(...gifts));
  }

  // src/app/scripts/navigation.js
  var draw = () => {
  };
  var steps = 0;
  var onNavigate = (renderer) => draw = renderer;
  var render = () => draw();
  function decode(text) {
    try {
      return decodeURIComponent(text);
    } catch {
      return text;
    }
  }
  var split = (text) => text.split("/").filter(Boolean).map(decode);
  function currentRoute() {
    const [path, sheet2] = (location.hash.slice(1) || "/home").split("!");
    const [name = "home", ...params] = split(path);
    return { path, name, params, sheet: sheet2 ? split(sheet2) : null };
  }
  function go(path, { replace = false } = {}) {
    if (location.hash === `#${path}`) {
      render();
      return;
    }
    if (replace) history.replaceState({ steps }, "", `#${path}`);
    else {
      steps += 1;
      history.pushState({ steps }, "", `#${path}`);
    }
    render();
  }
  var openSheet = (path) => go(`${currentRoute().path}!${path}`);
  function back(fallback = currentRoute().path) {
    if (steps > 0) history.back();
    else go(fallback, { replace: true });
  }
  function startNavigation() {
    steps = history.state?.steps || 0;
    addEventListener("popstate", (event) => {
      steps = event.state?.steps || 0;
      render();
    });
    document.addEventListener("click", (event) => {
      const link = event.target.closest('a[href^="#/"]');
      if (!link || event.ctrlKey || event.metaKey || event.shiftKey) return;
      event.preventDefault();
      go(link.getAttribute("href").slice(1));
    });
  }

  // src/app/scripts/notice.js
  var SECONDS = 7;
  var timer;
  var onAction = null;
  function hideNotice() {
    clearTimeout(timer);
    if (byId("notice").contains(document.activeElement)) byId("screen").focus({ preventScroll: true });
    byId("notice").innerHTML = "";
    onAction = null;
  }
  function showNotice(text, { action = "", run = null, stays = false } = {}) {
    clearTimeout(timer);
    onAction = run;
    byId("notice").innerHTML = html`
    <p>${text}</p>
    ${action && html`<button type="button" data-do="notice-action">${action}</button>`}
    ${stays && html`<button type="button" data-do="notice-close" aria-label="Close">×</button>`}
  `;
    if (!stays) timer = setTimeout(hideNotice, SECONDS * 1e3);
  }
  var actions = {
    "notice-action"() {
      const run = onAction;
      hideNotice();
      run?.();
    },
    "notice-close": hideNotice
  };

  // src/app/scripts/cats.js
  var tasksOf = (cat) => rules_default.tasks[cat.art] || rules_default.tasks.Miso;
  var photoTask = (cat) => tasksOf(cat).find(({ id }) => id === "photo");
  var catTask = (cat) => tasksOf(cat).find(({ id }) => id === "cat");
  var lastTime = (cat, taskId) => Math.max(
    0,
    ...Object.entries(me().done).filter(([key]) => key.endsWith(`-${cat.id}-${taskId}`)).map(([, time]) => time)
  );
  var isDone = (cat, taskId) => Boolean(me().done[taskVoucherId(cat.id, taskId, now())]);
  var isAsleepBeside = (cat) => lastTime(cat, "cat") > 0;
  var isNear = (cat) => isAsleepBeside(cat) || lastTime(cat, "photo") > 0;
  var nearCats = () => cats.filter(isNear);
  var farCats = () => cats.filter((cat) => !isNear(cat));
  function latestMoment() {
    const moments = cats.flatMap(
      (cat) => ["photo", "cat"].map((taskId) => ({ cat, taskId, time: lastTime(cat, taskId) }))
    );
    const latest = moments.sort((a, b) => b.time - a.time)[0];
    return latest?.time ? latest : null;
  }
  var photosDone = () => cats.filter((cat) => isDone(cat, "photo")).length;
  var visitsToday = () => me().orders.filter((order2) => order2.way === "dinein" && !order2.cancelled && order2.at >= startOfDay(now()));
  function whyNotNow(taskId) {
    if (isGuest()) return "guest";
    const orders = visitsToday();
    if (!orders.length) return "away";
    const visits = orders.filter((order2) => stepOf(order2) !== "received");
    if (!visits.length) return "soon";
    if (taskId === "photo" && visits.every((order2) => order2.photo)) return "photo taken";
    return "";
  }
  function baristaCode(cat) {
    const seed = Math.floor(startOfDay(now()) / 1e3) + cats.indexOf(cat) * 7919;
    return String(1e3 + seed % 8999);
  }
  function finishTask(cat, taskId) {
    const key = taskVoucherId(cat.id, taskId, now());
    if (me().done[key]) return [];
    const task = taskId === "photo" ? photoTask(cat) : catTask(cat);
    const from = taskId === "photo" ? `${cat.name}’s photo` : `${cat.name} ${task.done}`;
    const vouchers = [newVoucher(key, from, task, now())];
    change((record) => {
      record.done[key] = now();
      if (taskId === "photo")
        visitsToday().find((order2) => !order2.photo && stepOf(order2) !== "received").photo = cat.id;
    });
    if (taskId === "photo" && photosDone() === cats.length) {
      vouchers.push(newVoucher(`${seasonKey(now())}-all`, "All the photos", rules_default.allPhotos, now()));
    }
    change((record) => record.vouchers.unshift(...vouchers));
    return vouchers;
  }

  // src/app/scripts/screens/parts.js
  function voucherTitle(voucher) {
    if (voucher.off) return `${money(voucher.off)} off`;
    return `Free ${voucher.free === "drink" ? "drink" : nameOf(voucher.free).toLowerCase()}`;
  }
  var untilText = (voucher) => `until ${dayMonth(voucher.ends)}`;
  var backBar = (title2, fallback, extra = "") => html`
  <header class="bar">
    <button class="round" type="button" data-do="back" data-value="${fallback}" aria-label="Back">
      ${icon("back")}
    </button>
    <h1>${title2}</h1>
    ${extra}
  </header>
`;
  var stepper = (quantity, { remove = false } = {}) => html`
  <div class="stepper">
    <button
      type="button"
      data-do="draft-quantity"
      data-value="-1"
      aria-label="${quantity === 1 && remove ? "Remove" : "One less"}"
      ${quantity === 1 && !remove ? "disabled" : ""}
    >
      ${icon("minus")}
    </button>
    <b aria-live="polite">${quantity}</b>
    <button type="button" data-do="draft-quantity" data-value="1" aria-label="One more">
      ${icon("plus")}
    </button>
  </div>
`;
  var segments = (name, title2, items, chosen) => html`
  <fieldset class="choice">
    <legend>${title2}</legend>
    <div class="segments">
      ${items.map(
    ([value, text]) => html`
          <label>
            <input
              type="radio"
              name="${name}"
              value="${value}"
              data-change="draft-choice"
              ${value === chosen ? "checked" : ""}
            />
            <span>${text}</span>
          </label>
        `
  )}
    </div>
  </fieldset>
`;

  // src/shop/scripts/validation.js
  var EMAIL = /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)*\.[^\s@.]{2,}$/;
  var emailProblem = (email) => EMAIL.test(email) ? "" : "Check the email. It should look like name@example.com.";

  // src/app/scripts/screens/welcome.js
  var MONTHS = Array.from(
    { length: 12 },
    (_, month2) => new Date(2026, month2, 1).toLocaleString("en-US", { month: "long" })
  );
  var typed = {};
  var problems = {};
  var field = (name, label, type, autocomplete) => html`
  <label class="field">
    <span>${label}</span>
    <input
      id="${name}"
      name="${name}"
      type="${type}"
      autocomplete="${autocomplete}"
      maxlength="${name === "name" ? 24 : 80}"
      value="${typed[name] || ""}"
      ${problems[name] ? "aria-invalid=true" : ""}
      aria-describedby="${name}-problem"
      data-input="welcome-typing"
    />
    <small class="problem" id="${name}-problem">${problems[name]}</small>
  </label>
`;
  var favourite = () => cats.find(({ id }) => id === typed.favourite) || cats[1] || cats[0];
  var since = () => new Date(now()).toLocaleString("en-US", { month: "long", year: "numeric" });
  var card = () => html`
  <div class="member small-card" aria-hidden="true">
    ${lyingCat(favourite())}
    <h2 id="preview-name">${typed.name || "Your name"}</h2>
    <small>Friend of <span id="preview-cat">${favourite().name}</span> since ${since()}</small>
  </div>
`;
  var joinView = () => html`
  <form class="page welcome" data-submit="join" novalidate>
    <h1>Take a seat</h1>
    <p class="soft">Six cats live here. They like people they know.</p>
    ${card()} ${field("name", "Your first name", "text", "given-name")}
    ${field("email", "Your email", "email", "email")}
    <fieldset class="field">
      <legend>Your favourite cat</legend>
      <div class="faces">
        ${cats.map(
    (cat) => html`
            <label>
              <input
                type="radio"
                name="favourite"
                value="${cat.id}"
                data-change="welcome-cat"
                ${cat === favourite() ? "checked" : ""}
              />
              <span>${faceArt(cat)}${cat.name}</span>
            </label>
          `
  )}
      </div>
    </fieldset>
    <label class="field">
      <span>Your birthday month</span>
      <select name="birthMonth" data-change="welcome-typing">
        <option value="0">I’d rather not say</option>
        ${MONTHS.map(
    (name, index) => html`
            <option value="${index + 1}" ${Number(typed.birthMonth) === index + 1 ? "selected" : ""}>
              ${name}
            </option>
          `
  )}
      </select>
      <small>That month, one drink is on us.</small>
    </label>
    <button class="button" type="submit">Get my card</button>
    <div class="link-row">
      <a class="link" href="#/sign-in">I have a card</a>
      <button class="link" type="button" data-do="look-around">Just looking</button>
    </div>
    <small class="soft centred">Practice app. Everything stays on this phone.</small>
  </form>
`;
  var signInView = () => html`
  <form class="page welcome" data-submit="sign-in" novalidate>
    <h1>Welcome back</h1>
    <p class="soft">The card from our website works here too.</p>
    <div class="sleeper">${lyingCat(cats[1] || cats[0])}</div>
    ${field("email", "Your email", "email", "email")}
    <button class="button" type="submit">Sign in</button>
    <div class="link-row">
      <button class="link" type="button" data-do="fill-test-member">Use the test card, Sam</button>
      <a class="link" href="#/welcome">Get a card</a>
    </div>
    <small class="soft centred">No password: this practice app sends nothing.</small>
  </form>
`;
  var welcome = { view: joinView, isPlain: true };
  var signIn2 = { view: signInView, isPlain: true };
  function showProblems(found) {
    problems = found;
    render();
    document.querySelector("[aria-invalid]")?.focus();
    return Object.values(found).some(Boolean);
  }
  var actions2 = {
    "welcome-typing"(element2) {
      typed[element2.name] = element2.value;
      const name = document.getElementById("preview-name");
      if (name && element2.name === "name") name.textContent = element2.value.trim() || "Your name";
    },
    "welcome-cat"(element2) {
      typed.favourite = element2.value;
      render();
    },
    join() {
      const email = tidyEmail(typed.email || "");
      const name = (typed.name || "").trim();
      const failed = showProblems({
        name: name ? "" : "Tell us what to call you.",
        email: isMember(email) ? "This email already has a card. Tap “I have a card”." : email ? emailProblem(email) : "We need an email for your card."
      });
      if (failed) return;
      const birthMonth = Number(typed.birthMonth) || 0;
      const isSaved = join({ email, name, favouriteCat: favourite().id, birthMonth });
      finish();
      if (!isSaved)
        showNotice("This phone is full, so your card is gone when you close the app.", { stays: true });
    },
    "sign-in"() {
      const email = tidyEmail(typed.email || "");
      const problem = email ? emailProblem(email) : "Type the email of your card.";
      const unknown = isMember(email) ? "" : "No card has this email yet. You can get one for free.";
      if (showProblems({ email: problem || unknown })) return;
      enter(email);
      finish();
    },
    "fill-test-member"() {
      typed.email = test_accounts_default.member.email;
      problems = {};
      render();
      document.querySelector(".button[type=submit]").focus();
    },
    "look-around"() {
      problems = {};
      go("/home", { replace: true });
    }
  };
  function finish() {
    typed = {};
    problems = {};
    go(returnTo || "/home", { replace: true });
    returnTo = "";
  }
  var returnTo = "";
  var comeBackTo = (path) => returnTo = path;

  // src/app/scripts/screens/basket.js
  var PLAN = { width: 358, height: 236 };
  var TABLES = [
    [52, 96],
    [118, 96],
    [184, 96],
    [250, 96],
    [151, 150],
    [217, 150],
    [283, 150],
    [184, 204],
    [250, 204]
  ];
  var PROBLEMS = {
    table: "Tap your table first.",
    street: "Where should we bring it?",
    number: "Add the house number.",
    town: `We only deliver in ${shop.town}. Leave out the town if it is here.`,
    phone: "This number looks too short."
  };
  var shownProblem = "";
  var editsAddress = false;
  var shownTotal = null;
  var minutesFromNow = (minutes) => now() + minutes * 6e4;
  var problemText = (...codes) => codes.includes(shownProblem) && html`<p class="problem" id="place-problem">${PROBLEMS[shownProblem]}</p>`;
  var tablePicker = () => html`
  <fieldset class="plan" id="place">
    <legend class="hidden">Your table</legend>
    ${art("app", "tables")}
    ${TABLES.map(
    ([x, y], index) => html`
        <label style="left:${x / PLAN.width * 100}%;top:${y / PLAN.height * 100}%">
          <input
            type="radio"
            name="table"
            value="${index + 1}"
            aria-label="Table ${index + 1}"
            data-change="choose-table"
            ${me().place.table === index + 1 ? "checked" : ""}
          />
          <span aria-hidden="true">${index + 1}</span>
        </label>
      `
  )}
  </fieldset>
  ${problemText("table") || html`<p class="soft caption">
      Its number is on the wood.
      <button class="link" type="button" data-do="take-away-instead">Take away instead</button>
    </p>`}
`;
  function collectPicker() {
    const { open, next } = kitchen();
    const times = collectTimes(now(), shop.hours);
    const chosen = times.includes(me().place.collectAt) ? me().place.collectAt : 0;
    return html`
    <section class="collect" id="place">
      <span class="thing">${art("app", "to-go")}</span>
      <label class="field">
        <span>Collect it</span>
        <select data-change="choose-time">
          ${open && html`<option value="0">Soonest, ${clockTime(minutesFromNow(rules_default.minutes.takeaway))}</option>`}
          ${times.map((time) => html`<option value="${time}" ${time === chosen ? "selected" : ""}>${whenText(time)}</option>`)}
        </select>
        <small>${open ? shop.address : `We open at ${whenText(next)}.`}</small>
      </label>
    </section>
  `;
  }
  var fieldWithProblem = () => shownProblem && (shownProblem === "phone" ? "phone" : "street");
  var addressField = (name, label, attributes = "") => html`
  <label class="field">
    <span>${label}</span>
    <input
      id="address-${name}"
      name="${name}"
      value="${me().place[name]}"
      maxlength="${name === "phone" ? 24 : 120}"
      autocomplete="${{ street: "street-address", phone: "tel", note: "off" }[name]}"
      ${name === "phone" ? "type=tel" : ""}
      ${name === fieldWithProblem() ? "aria-invalid=true aria-describedby=place-problem" : ""}
      data-input="type-address"
    />
    ${attributes}
  </label>
`;
  function addressCard() {
    const { street, phone, note } = me().place;
    if (street && !editsAddress && !shownProblem) {
      return html`
      <section class="parcel-label" id="place">
        <div>
          <p>To</p>
          <h2>${myCard().name || "You"}</h2>
          <p>${street}<br />${shop.town}</p>
          <small>${[phone, note].filter(Boolean).join(" · ")}</small>
        </div>
        <span class="stamp">${art("decor", "parcel")}</span>
        <button class="link" type="button" data-do="edit-address">Change</button>
      </section>
    `;
    }
    return html`
    <section class="address" id="place">
      ${addressField("street", `Street and number, ${shop.town}`, problemText("street", "number", "town"))}
      <div class="two">
        ${addressField("phone", "Phone", problemText("phone"))} ${addressField("note", "A note for the door")}
      </div>
      <p class="soft caption">
        We only deliver in ${shop.town}.
        <button class="link" type="button" data-do="take-away-instead">Take away instead</button>
      </p>
    </section>
  `;
  }
  var place = () => ({ dinein: tablePicker, takeaway: collectPicker, delivery: addressCard })[me().place.way]();
  function title() {
    const { way: way2, table } = me().place;
    if (way2 === "takeaway") return "Ready to go";
    if (way2 === "delivery") return "To your door";
    return table ? `Table ${table}, please` : "Which table?";
  }
  function basketLine(line2, index, sums) {
    const item = findItem(line2.id);
    const position = me().basket.lines.indexOf(line2);
    return html`
    <li>
      <button type="button" data-do="edit-line" data-value="${position}">
        <span class="thumb">${itemArt(item, line2.chosen)}</span>
        <span class="grow"
          ><b>${item.name}</b
          ><small
            >${[choiceText(item, line2.chosen)].filter(Boolean).map((text) => `${text} `)}<span class="change"
              >Change</span
            ></small
          ></span
        >
        <span class="quantity">${line2.quantity}</span>
        <span class="money">${exactMoney(sums.each[index] * line2.quantity)}</span>
      </button>
    </li>
  `;
  }
  var leftHere = () => linesLeftHere().map(
    (line2) => html`<p class="note">
        ${findItem(line2.id).name} is dine in only: he melts on the way. He is not in this order.
      </p>`
  );
  function suggestion() {
    if (me().place.way !== "delivery") return null;
    const better = cheaperWith();
    if (!better) return null;
    const { item, total } = better;
    return html`
    <section class="cheaper">
      <span class="thumb">${itemArt(item)}</span>
      <p class="grow">
        <b>${item.name} would make it cheaper</b>
        <small>Add ${money(item.price)} and delivery is free. You pay ${exactMoney(total)}.</small>
      </p>
      <button
        class="round add"
        type="button"
        data-do="add-cheaper"
        data-value="${item.id}"
        aria-label="Add ${item.name}"
      >
        ${icon("plus")}
      </button>
    </section>
  `;
  }
  function voucherFace(voucher) {
    const cat = cats.find(({ name }) => voucher.from.startsWith(name));
    return html`<span class="face awake">${cat ? faceArt(cat) : art("decor", "rosette")}</span>`;
  }
  function voucherRow(sums) {
    if (isGuest() || !usableVouchers().length) return null;
    const voucher = voucherInUse();
    const waiting = chosenVoucherWaits();
    if (!voucher) {
      const count = usableVouchers().length;
      return html`
      <button class="voucher quiet" type="button" data-do="choose-voucher">
        <span class="grow">${count === 1 ? "You have a voucher" : `You have ${count} vouchers`}</span>
        <span class="link">See ${count === 1 ? "it" : "them"}</span>
      </button>
    `;
    }
    return html`
    ${waiting && html`<p class="note">
        ${voucherTitle(waiting.voucher)}: ${waiting.problem.toLowerCase()}. We kept it for you.
      </p>`}
    <button class="voucher" type="button" data-do="choose-voucher">
      ${voucherFace(voucher)}
      <span class="grow"><b>${voucherTitle(voucher)}</b><small>${voucher.from}</small></span>
      <span class="link">Change</span>
      <span class="money">−${exactMoney(sums.voucher)}</span>
    </button>
  `;
  }
  var sumLine = (name, amount, className = "") => html`<div class="${className}">
    <dt>${name}</dt>
    <dd>${amount}</dd>
  </div>`;
  function sumList(sums) {
    const { way: way2 } = me().place;
    const limit = freeDeliveryFrom(myLevel().level, shop.freeFrom);
    const deliveryName = sums.fee && limit ? `Delivery, free from ${money(limit)}` : "Delivery";
    return html`
    <dl class="sums">
      ${(sums.nap > 0 || way2 === "delivery" || sums.voucher > 0) && sumLine("Items", exactMoney(sums.items))}
      ${sums.nap > 0 && sumLine(`Nap hour, ${rules_default.napHour.percent}% off drinks`, `−${exactMoney(sums.nap)}`, "good")}
      ${sums.voucher > 0 && sumLine("Voucher", `−${exactMoney(sums.voucher)}`, "good")}
      ${way2 === "delivery" && sumLine(deliveryName, sums.fee ? exactMoney(sums.fee) : "Free")}
      ${sumLine("Total", exactMoney(sums.total), "total")}
    </dl>
  `;
  }
  var PAY = { dinein: "Pay at your table.", takeaway: "Pay at the counter.", delivery: "Pay at the door." };
  function footer(sums) {
    const { way: way2 } = me().place;
    if (orderProblem() === "closed") {
      const { next } = kitchen();
      return html`
      <footer class="foot">
        <p>We open at ${whenText(next)}. Your basket is safe.</p>
        <div class="button-pair">
          <button class="button" type="button" data-do="take-away-instead">Collect it then</button>
          <button class="button line" type="button" data-do="practice-time">Try it as at 2:20 pm</button>
        </div>
      </footer>
    `;
    }
    const paws = sums.paws === 1 ? "1 paw" : `${sums.paws} paws`;
    return html`
    <footer class="foot">
      <button class="button wide" type="button" data-do="place-order">
        <span>${isGuest() ? "Get a card and order" : "Place order"}</span
        ><span>${exactMoney(sums.total)}</span>
      </button>
      <p>${PAY[way2]} ${sums.paws > 0 && `This brings ${paws}.`}</p>
    </footer>
  `;
  }
  var empty = () => html`
  <div class="basket">
    ${backBar("Your basket", "/order")}
    <div class="page empty">
      <span class="sleeper-in-box">${art("decor", "parcel")}</span>
      <h2>Nothing here yet</h2>
      ${leftHere()}
      <button class="button" type="button" data-do="to-menu">See the menu</button>
    </div>
  </div>
`;
  function view() {
    const lines = basketLines();
    if (!lines.length) return empty();
    const sums = basketSums();
    shownTotal = sums.total;
    const freeLarge = lines.some(({ chosen }) => chosen.size === "Large") && largeIsFree(myLevel().level, madeAt());
    return html`
    <div class="basket">
      ${backBar(title(), "/order", html`<button class="link" type="button" data-do="clear-basket">Clear all</button>`)}
      <div class="page tight">
        ${place()}
        <ul class="lines">
          ${lines.map((line2, index) => basketLine(line2, index, sums))}
        </ul>
        ${leftHere()}
        <button class="link more" type="button" data-do="to-menu">${icon("plus")} Add something else</button>
        ${suggestion()} ${voucherRow(sums)} ${sumList(sums)}
        ${freeLarge && html`<p class="note">Tuesday: the larger cups cost the same, for ${myLevel().level.name} members.</p>`}
      </div>
      ${footer(sums)}
    </div>
  `;
  }
  var basket = { view, tab: "order", isPlain: true };
  var voucherChoice = ({ voucher, off, problem }, inUse) => html`
  <li>
    <button
      type="button"
      data-do="use-voucher"
      data-value="${voucher.id}"
      ${off || voucher.free && voucher.free !== "drink" ? "" : "disabled"}
    >
      ${voucherFace(voucher)}
      <span class="grow">
        <b>${voucherTitle(voucher)}</b>
        <small>${problem || `${voucher.from}, ${untilText(voucher)}`}</small>
      </span>
      ${voucher === inUse ? html`<span class="tick" aria-label="In use">${icon("tick")}</span>` : off > 0 && html`<span class="money">−${exactMoney(off)}</span>`}
    </button>
  </li>
`;
  var voucherSheet = {
    view: () => html`
    <button class="round close" type="button" data-do="close-sheet" aria-label="Close">
      ${icon("close")}
    </button>
    <div class="sheet-body">
      <div class="sheet-words">
        <h1 id="sheet-title">One for each order</h1>
        <ul class="voucher-list">
          ${vouchersForBasket().map((entry) => voucherChoice(entry, voucherInUse()))}
        </ul>
        <button class="link" type="button" data-do="use-voucher" data-value="none">
          Keep them all for later
        </button>
      </div>
    </div>
  `
  };
  function useVoucher(id) {
    const { free } = usableVouchers().find((voucher) => voucher.id === id) || {};
    const isDish = free && free !== "drink" && findItem(free);
    if (isDish && !basketLines().some((line2) => line2.id === free)) addToBasket(free, {});
    change((record) => record.basket.voucher = id);
  }
  var isPlacing = false;
  function showProblem(problem) {
    shownProblem = problem;
    render();
    const spot = document.getElementById("place");
    spot.scrollIntoView({ block: "center" });
    (spot.querySelector("[aria-invalid]") || spot.querySelector("input")).focus({ preventScroll: true });
  }
  function tryToPlace() {
    if (isGuest()) {
      comeBackTo("/basket");
      go("/welcome");
      return;
    }
    const problem = orderProblem();
    if (problem) {
      if (problem === "closed") render();
      else showProblem(problem);
      return;
    }
    if (!navigator.onLine) {
      showNotice("No connection. Your basket is safe.", { action: "Try again", run: tryToPlace, stays: true });
      return;
    }
    const { total } = basketSums();
    if (total !== shownTotal) {
      render();
      showNotice(`Your total is now ${exactMoney(total)}. Tap again if that is fine.`);
      return;
    }
    hideNotice();
    const { order: order2, saved } = placeOrder();
    go(`/following/${order2.id}`, { replace: true });
    if (!saved) showNotice("This phone is full, so the app will forget this order when you close it.");
  }
  var actions3 = {
    "choose-table"(element2) {
      change(
        ({ place: place2 }) => Object.assign(place2, { table: Number(element2.value), tableDay: startOfDay(now()) })
      );
      shownProblem = "";
      render();
    },
    "choose-time"(element2) {
      change((record) => record.place.collectAt = Number(element2.value));
      render();
    },
    "type-address"(element2) {
      editsAddress = true;
      change((record) => record.place[element2.name] = element2.value);
      if (shownProblem) {
        shownProblem = "";
        element2.removeAttribute("aria-invalid");
        document.getElementById("place-problem")?.remove();
      }
    },
    "edit-address"() {
      editsAddress = true;
      render();
      document.getElementById("address-street").focus();
    },
    "take-away-instead"() {
      change((record) => record.place.way = "takeaway");
      shownProblem = "";
      render();
    },
    "edit-line": (element2) => openSheet(`line/${element2.dataset.value}`),
    "add-cheaper"(element2) {
      addToBasket(element2.dataset.value, {});
      render();
    },
    "choose-voucher": () => openSheet("voucher"),
    "use-voucher"(element2) {
      useVoucher(element2.dataset.value);
      back();
    },
    /** From the card or from a cat: straight to the basket when the gift is a dish. */
    "use-now"(element2) {
      useVoucher(element2.dataset.value);
      go(countItems() ? "/basket" : "/order");
    },
    "clear-basket"() {
      const before = structuredClone(me().basket);
      change(clearBasket);
      render();
      showNotice("Basket cleared.", {
        action: "Undo",
        run() {
          change((record) => record.basket = before);
          render();
        },
        stays: true
      });
    },
    "to-menu": () => go("/order"),
    "place-order"() {
      if (isPlacing) return;
      isPlacing = true;
      setTimeout(() => isPlacing = false, 600);
      editsAddress = false;
      tryToPlace();
    }
  };
  function basketBar() {
    const count = countItems();
    if (!count) return null;
    const sums = basketSums();
    const { way: way2, table } = me().place;
    const hint = {
      dinein: table ? `Dine in, table ${table}` : "Dine in",
      takeaway: "Take away",
      delivery: sums.untilFreeDelivery ? `${money(sums.untilFreeDelivery)} more and delivery is free` : "Delivery"
    }[way2];
    return html`
    <a class="basket-bar" href="#/basket">
      <span class="count">${count}</span>
      <span class="grow"><b>Basket</b><small>${hint}</small></span>
      <b>${exactMoney(sums.total + sums.voucher)}</b>
    </a>
  `;
  }

  // src/app/scripts/screens/card.js
  var PAST_VOUCHER_DAYS = 30;
  var SHOWN_ORDERS = 5;
  var monthName = (month2) => new Date(2026, month2 - 1, 1).toLocaleString("en-US", { month: "long" });
  function benefits(level) {
    const delivery = freeDeliveryFrom(level, shop.freeFrom);
    const below = LEVELS[LEVELS.indexOf(level) - 1];
    return [
      level.freeDeliveryFrom && `Free delivery from ${money(delivery)}`,
      level.monthlyDrink && "One free drink each month",
      level.earlySeason && "The next season’s drinks a week early",
      level.largeDay && !below?.largeDay && "A larger drink for the same price on Tuesdays"
    ].filter(Boolean);
  }
  function allBenefits(level) {
    const own = LEVELS.slice(0, LEVELS.indexOf(level) + 1).flatMap(
      (one) => benefits(one).filter((text) => one === level || !text.startsWith("Free delivery"))
    );
    const { from, to, percent } = rules_default.napHour;
    const { birthMonth } = me();
    return [
      ...own,
      birthMonth ? `A free drink in ${monthName(birthMonth)}, your birthday month` : "A free drink in your birthday month",
      `Nap hour: ${percent}% off drinks here, ${from - 12} to ${to - 12} pm${isNapHour(now()) ? ", now" : ""}`
    ];
  }
  function way(paws, next) {
    const last = LEVELS.at(-1).from;
    const at = (value) => Math.min(100, value / last * 100);
    return html`
    <div class="way" aria-hidden="true">
      <span class="paw" style="left:${at(paws)}%">${art("decor", "stamp")}</span>
      <span class="plank"></span>
      ${LEVELS.map(
      ({ name, from }) => html`
          <small
            class="${levelFor(paws).level.name === name ? "here" : ""}"
            style="${from === last ? "right:0" : `left:${at(from)}%${from ? ";transform:translateX(-50%)" : ""}`}"
          >
            ${name}
          </small>
        `
    )}
    </div>
    <p>${paws} ${paws === 1 ? "paw" : "paws"} this year. ${next.missing} more to ${next.next.name}.</p>
  `;
  }
  function voucherLine(voucher) {
    const words = html`<span>${voucherTitle(voucher)}<small>${voucher.from}</small></span>`;
    if (!isUsable(voucher, now())) {
      const side = voucher.used ? "used" : `ended ${dayMonth(voucher.ends)}`;
      return html`<li class="soft">${words}<span>${side}</span></li>`;
    }
    return html`
    <li>
      <button type="button" data-do="use-now" data-value="${voucher.id}">
        ${words}<span>${untilText(voucher)}<b class="good">Use it</b></span>
      </button>
    </li>
  `;
  }
  function voucherList() {
    const recent = me().vouchers.filter(
      (voucher) => voucher.used || voucher.ends > addDays(now(), -PAST_VOUCHER_DAYS)
    );
    const sorted = recent.sort(
      (a, b) => isUsable(b, now()) - isUsable(a, now()) || (isUsable(a, now()) ? a.ends - b.ends : b.ends - a.ends)
    );
    if (!sorted.length)
      return html`<p class="soft">None yet. <a class="link" href="#/cats">A cat may bring you one.</a></p>`;
    return html`<ul class="rows">
    ${sorted.slice(0, 12).map(voucherLine)}
  </ul>`;
  }
  function orderLine(order2) {
    const names = order2.lines.map((line2) => nameOf(line2.id)).join(", ");
    const today = new Date(order2.at).toDateString() === new Date(now()).toDateString();
    return html`
    <li>
      <a href="#/following/${order2.id}">
        <span
          >${names}<small
            >${today ? `today, ${clockTime(order2.at)}` : dayMonth(order2.at)}${stepOf(order2) === "cancelled" && ", cancelled"}</small
          ></span
        >
        <span>${exactMoney(order2.total)}</span>
      </a>
    </li>
  `;
  }
  var guestView = () => html`
  <div class="page card-page">
    <h1>A card costs nothing</h1>
    <p class="soft">One dollar is one paw. Paws bring you closer to the cats.</p>
    <div class="button-pair">
      <a class="button" href="#/welcome">Get my card</a><a class="button line" href="#/sign-in">Sign in</a>
    </div>
    ${LEVELS.map(
    (level) => html`
        <h2>${level.name}${level.from > 0 && `, from ${level.from} paws`}</h2>
        <ul class="rows">
          ${(level.from ? benefits(level) : allBenefits(level)).map((text) => html`<li>${text}</li>`)}
        </ul>
      `
  )}
  </div>
`;
  function view2() {
    if (isGuest()) return guestView();
    const paws = myPaws();
    const standing = levelFor(paws);
    const { level } = standing;
    const { name, favouriteCat } = myCard();
    const cat = cats.find(({ id }) => id === favouriteCat) || cats[0];
    const orders = me().orders.slice(0, SHOWN_ORDERS);
    const higher = LEVELS.slice(LEVELS.indexOf(level) + 1);
    return html`
    <div class="page card-page">
      <section class="member">
        ${lyingCat(cat)}
        <h1>${level.name}</h1>
        <p>${name}, friend of ${cat.name}</p>
        ${standing.next ? way(paws, standing) : html`<p class="top">The cats have chosen you. ${paws} paws this year.</p>`}
      </section>
      <h2>Vouchers</h2>
      ${voucherList()}
      <h2>What ${level.name} brings</h2>
      <ul class="rows">
        ${allBenefits(level).map((text) => html`<li>${text}</li>`)}
      </ul>
      ${higher.map(
      (one) => html`
          <h2>At ${one.name}, ${one.from - paws} paws away</h2>
          <ul class="rows soft">
            ${benefits(one).map((text) => html`<li>${text}</li>`)}
          </ul>
        `
    )}
      ${orders.length > 0 && html`<h2>Your last orders</h2>
          <ul class="rows">
            ${orders.map(orderLine)}
          </ul>`}
      <p class="soft small">One dollar is one paw, counted for 12 months.</p>
      <button class="link" type="button" data-do="sign-out">Sign out</button>
    </div>
  `;
  }
  var card2 = { view: view2, tab: "card" };
  var actions4 = {
    "sign-out"() {
      leave();
      go("/welcome", { replace: true });
    }
  };

  // src/app/scripts/data/photos.js
  var SIDE = 640;
  var keyOf2 = (catId) => `catnap-photo-${signedInEmail()}-${catId}`;
  var SAFE = /^data:image\/jpeg;base64,[\w+/=]+$/;
  function photoOf(catId) {
    const saved = readStored(keyOf2(catId));
    return SAFE.test(saved || "") ? saved : "";
  }
  var keepPhoto = (catId, dataUrl) => store(keyOf2(catId), dataUrl);
  async function squarePhoto(source) {
    const image = new Image();
    image.src = source;
    await image.decode();
    const side = Math.min(image.naturalWidth, image.naturalHeight);
    const canvas = Object.assign(document.createElement("canvas"), { width: SIDE, height: SIDE });
    canvas.getContext("2d").drawImage(
      image,
      (image.naturalWidth - side) / 2,
      (image.naturalHeight - side) / 2,
      side,
      side,
      0,
      0,
      SIDE,
      SIDE
    );
    return canvas.toDataURL("image/jpeg", 0.8);
  }
  async function photoFromFile(file) {
    const url = URL.createObjectURL(file);
    try {
      return await squarePhoto(url);
    } finally {
      URL.revokeObjectURL(url);
    }
  }
  function photoFromDrawing(svg) {
    const copy = svg.cloneNode(true);
    copy.setAttribute("xmlns", "http://www.w3.org/2000/svg");
    copy.setAttribute("width", SIDE);
    copy.setAttribute("height", SIDE);
    const isAwake = copy.classList.contains("awake");
    for (const eyes of copy.querySelectorAll(isAwake ? ".eyes-closed" : ".eyes-open")) eyes.remove();
    return squarePhoto(`data:image/svg+xml,${encodeURIComponent(copy.outerHTML)}`);
  }

  // src/app/scripts/screens/room.js
  var EVENING = 18;
  var MORNING = 6;
  var list = (names) => new Intl.ListFormat("en").format(names);
  function describe() {
    const asleep = cats.filter(isAsleepBeside).map(({ name }) => name);
    const near = cats.filter((cat) => isNear(cat) && !isAsleepBeside(cat)).map(({ name }) => name);
    const far = cats.filter((cat) => !isNear(cat)).map(({ name }) => name);
    return [
      asleep.length && `Asleep beside you: ${list(asleep)}.`,
      near.length && `On your sofa: ${list(near)}.`,
      far.length && `Watching from the shelf: ${list(far)}.`
    ].filter(Boolean).join(" ");
  }
  function room({ arriving = null } = {}) {
    const picture2 = drawing("app", "room");
    const hour = new Date(now()).getHours();
    picture2.classList.toggle("evening", hour >= EVENING || hour < MORNING);
    picture2.classList.toggle("snow", seasonKey(now()).endsWith("winter"));
    for (const cat of cats) {
      const distance = isNear(cat) ? "near" : "far";
      const place2 = picture2.querySelector(
        `.place[data-cat="${cat.art}"]${distance === "near" ? ".near" : ":not(.near)"}`
      );
      if (!place2) continue;
      const portrait = catPortrait(cat);
      portrait.setAttribute("width", 220);
      portrait.setAttribute("height", 104);
      place2.append(portrait);
      place2.classList.toggle("awake", !isAsleepBeside(cat));
      if (cat === arriving) place2.classList.add("arriving");
    }
    picture2.setAttribute("role", "img");
    picture2.setAttribute("aria-label", describe());
    picture2.removeAttribute("aria-hidden");
    return html`${trusted(picture2.outerHTML)}`;
  }
  var matrixOf = (place2) => place2.transform.baseVal.consolidate().matrix;
  var asCss = ({ x, y, scale }) => `translate(${x}px, ${y}px) scale(${scale})`;
  function playArrival(root) {
    const cat = root.querySelector(".arriving");
    if (!cat || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const shelf = root.querySelector(`.place:not(.near)[data-cat="${cat.dataset.cat}"]`);
    const [from, to] = [matrixOf(shelf), matrixOf(cat)].map(({ e, f, a }) => ({ x: e, y: f, scale: a }));
    const middle = {
      x: (from.x + to.x) / 2,
      y: Math.min(from.y, to.y) + Math.abs(to.y - from.y) * 0.25,
      scale: (from.scale + to.scale) / 2
    };
    const landing = document.createComment("landing");
    cat.replaceWith(landing);
    root.querySelector(".travel").append(cat);
    const flight = cat.animate(
      [from, middle, to].map((step) => ({ transform: asCss(step) })),
      { duration: 900, easing: "cubic-bezier(.4,0,.3,1)" }
    );
    flight.finished.then(
      () => landing.replaceWith(cat),
      () => {
      }
      // the screen was left before it landed
    );
  }

  // src/app/scripts/screens/cats.js
  var NUMBERS = ["None", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight"];
  var giftOf = (task) => task.off ? `${money(task.off)} off` : `free ${task.free === "drink" ? "drink" : nameOf(task.free).toLowerCase()}`;
  var lastDay = () => dayMonth(seasonEnds(now()) - 1);
  var onSofa = (cat) => html`
  <li>
    <a href="#/cats/${cat.id}">
      ${lyingCat(cat, { awake: !isAsleepBeside(cat) })}
      <h2>${cat.name}</h2>
      <small>${isAsleepBeside(cat) ? catTask(cat).done : "photo taken"}</small>
    </a>
  </li>
`;
  var onShelf = (cat) => html`
  <li>
    <a href="#/cats/${cat.id}">
      ${lyingCat(cat, { awake: true })}
      <span class="words"
        ><h2>${cat.name}</h2>
        <small>${photoTask(cat).title}</small></span
      >
    </a>
  </li>
`;
  var inRows = (list2) => Array.from({ length: Math.ceil(list2.length / 3) }, (_, row) => list2.slice(row * 3, row * 3 + 3));
  function allPhotos() {
    const left = cats.length - photosDone();
    const text = left ? `All ${NUMBERS[cats.length]?.toLowerCase() ?? cats.length} photos by ${lastDay()}: ${giftOf(rules_default.allPhotos)}. ${NUMBERS[left] ?? left} to go.` : "All the photos are taken. The cheesecake is on your card.";
    return html`<section class="page all-photos">
    <span>${art("menu", "cake")}</span>
    <p>${text}</p>
  </section>`;
  }
  var listView = () => html`
  <div class="cats">
    <header class="page">
      <h1>The cats</h1>
      <p class="soft">One photo with each order at a table. Let them sleep.</p>
    </header>
    ${inRows(nearCats()).map(
    (row) => html`<ul class="seat">
          ${row.map(onSofa)}
        </ul>`
  )}
    ${farCats().length > 0 && html`<ul class="cat-shelves">
        ${farCats().map(onShelf)}
      </ul>`}
    ${allPhotos()}
  </div>
`;
  var catsScreen = { view: listView, tab: "cats" };
  function taskState(cat, taskId, button) {
    if (isDone(cat, taskId)) {
      const voucher = me().vouchers.find(({ id }) => id === taskVoucherId(cat.id, taskId, now()));
      if (!voucher) return null;
      return html`<p class="done-line">
      ${icon("tick")} ${voucherTitle(voucher)}, ${voucher.used ? "used" : untilText(voucher)}
    </p>`;
    }
    const reason = whyNotNow(taskId);
    if (!reason) return button;
    if (reason === "guest")
      return html`<button class="button line" type="button" data-do="join-first">Get a card first</button>`;
    if (reason === "photo taken")
      return html`<p class="note">One photo with each order. ${cat.name} will be here next time.</p>`;
    if (reason === "soon") return html`<p class="note">Opens when we begin your order.</p>`;
    return html`<p class="note">Opens when you order at a table. <a class="link" href="#/order">Order</a></p>`;
  }
  function oneView([id]) {
    const cat = cats.find((one) => one.id === id);
    if (!cat) return listView();
    const photo = photoTask(cat);
    const rare = catTask(cat);
    const own = photoOf(cat.id);
    return html`
    <div class="one-cat">
      <button class="round back" type="button" data-do="back" data-value="/cats" aria-label="Back">
        ${icon("back")}
      </button>
      <div class="hero">${albumArt(cat, 1)}</div>
      <div class="page">
        <h1>${cat.name}</h1>
        <p class="soft">${cat.job}, ${cat.age}. ${cat.notes[0]}</p>
        <section class="task">
          <span class="polaroid">
            ${own ? html`<img src="${own}" alt="Your photo of ${cat.name}" />` : html`<span class="blank">${icon("camera")}</span>`}
          </span>
          <div>
            <h2>${photo.title}</h2>
            <p>${giftOf(photo)}</p>
            <small>No flash, and please don’t wake ${cat.name}.</small>
          </div>
        </section>
        ${taskState(cat, "photo", html`<button class="button" type="button" data-do="open-camera" data-value="${id}">Take the photo</button>`)}
        <section class="decides">
          <h2>${cat.name} decides</h2>
          <p>${rare.title}: ${giftOf(rare)}</p>
          <small>Nobody can ask for it. ${cat.notes[1]}</small>
          ${taskState(cat, "cat", html`<button class="button line" type="button" data-do="open-code" data-value="${id}">Show the barista</button>`)}
        </section>
        <dl class="facts">
          <div>
            <dt>Breed</dt>
            <dd>${cat.breed}</dd>
          </div>
          <div>
            <dt>Loves</dt>
            <dd>${cat.loves}</dd>
          </div>
        </dl>
      </div>
    </div>
  `;
  }
  var catScreen = { view: oneView, tab: "cats" };
  var picture = "";
  var pictureProblem = "";
  var photoSheet = {
    onClose() {
      picture = "";
      pictureProblem = "";
    },
    view([id]) {
      const cat = cats.find((one) => one.id === id);
      if (!cat || isDone(cat, "photo")) return null;
      return html`
      <button class="round close" type="button" data-do="close-sheet" aria-label="Close">
        ${icon("close")}
      </button>
      <div class="sheet-body">
        <div class="sheet-words photo">
          <h1 id="sheet-title">${picture ? `Is that ${cat.name}?` : photoTask(cat).title}</h1>
          <span class="polaroid large">
            ${picture ? html`<img src="${picture}" alt="The photo you chose" />` : html`<span class="blank">${icon("camera")}</span>`}
          </span>
          <p class="problem" role="alert">${pictureProblem}</p>
          ${picture ? html`
                  <button class="button" type="button" data-do="keep-photo" data-value="${id}">
                    Keep it
                  </button>
                  <button class="link" type="button" data-do="other-photo">Take another</button>
                ` : html`
                  <label class="button">
                    Open the camera
                    <input type="file" accept="image/*" capture="environment" data-change="photo-chosen" />
                  </label>
                  <label class="link">
                    Choose a photo
                    <input type="file" accept="image/*" data-change="photo-chosen" />
                  </label>
                  <button class="link" type="button" data-do="practice-photo" data-value="${id}">
                    No cat near? Use a drawing
                  </button>
                `}
          <small class="soft">The photo stays on this phone.</small>
        </div>
      </div>
    `;
    }
  };
  var codeProblem = "";
  var codeSheet = {
    onClose: () => codeProblem = "",
    view([id]) {
      const cat = cats.find((one) => one.id === id);
      if (!cat || isDone(cat, "cat")) return null;
      return html`
      <button class="round close" type="button" data-do="close-sheet" aria-label="Close">
        ${icon("close")}
      </button>
      <form class="sheet-body" data-submit="check-code" data-value="${id}" novalidate>
        <div class="sheet-words">
          <h1 id="sheet-title">Show this at the counter</h1>
          <div class="claim">
            ${lyingCat(cat)}
            <p>${cat.name} ${catTask(cat).done}</p>
          </div>
          <label class="field code">
            <span>The barista types today’s code</span>
            <input
              id="code"
              name="code"
              inputmode="numeric"
              autocomplete="off"
              maxlength="4"
              ${codeProblem ? "aria-invalid=true" : ""}
              aria-describedby="code-problem"
            />
            <small class="problem" id="code-problem">${codeProblem}</small>
          </label>
          <button class="button" type="submit">Confirm</button>
          <small class="soft centred">You are practising, so here is the code: ${baristaCode(cat)}</small>
        </div>
      </form>
    `;
    }
  };
  var arrivingCat = null;
  function momentView([id, taskId]) {
    const cat = cats.find((one) => one.id === id);
    const voucher = me().vouchers.find((one) => one.id === taskVoucherId(id, taskId, now()));
    if (!cat || !voucher) return listView();
    const own = photoOf(id);
    const isLast = taskId === "photo" && photosDone() === cats.length;
    return html`
    <div class="moment">
      <h1>${taskId === "cat" ? `${cat.name} is asleep beside you` : `${cat.name} came down to your sofa`}</h1>
      <div class="room-frame">${room({ arriving: arrivingCat })}</div>
      <section class="ticket">
        <span class="polaroid">
          ${taskId === "photo" && own ? html`<img src="${own}" alt="Your photo of ${cat.name}" />` : albumArt(cat, 0)}
        </span>
        <div>
          <h2>${voucherTitle(voucher)}</h2>
          <p>${voucher.off ? `any order from ${money(rules_default.offFrom)}` : "with your next order"}</p>
          <small>Use it by ${dayMonth(voucher.ends)}</small>
        </div>
      </section>
      ${isLast && html`<p class="note">And that was the last one: ${giftOf(rules_default.allPhotos)} is on your card.</p>`}
      <a class="button" href="#/home">Back to the room</a>
      <button class="link" type="button" data-do="use-now" data-value="${voucher.id}">Use it now</button>
    </div>
  `;
  }
  var moment = {
    view: momentView,
    tab: "cats",
    isPlain: true,
    onShow(screen2) {
      if (arrivingCat) playArrival(screen2);
      arrivingCat = null;
    }
  };
  function celebrate(cat, taskId) {
    const wasNear = isNear(cat);
    if (!finishTask(cat, taskId).length) return;
    arrivingCat = wasNear ? null : cat;
    go(`/moment/${cat.id}/${taskId}`, { replace: true });
  }
  var catOf = (element2) => cats.find(({ id }) => id === element2.dataset.value);
  var actions5 = {
    "join-first"() {
      comeBackTo(currentRoute().path);
      go("/welcome");
    },
    "open-camera": (element2) => openSheet(`photo/${element2.dataset.value}`),
    "open-code": (element2) => openSheet(`code/${element2.dataset.value}`),
    async "photo-chosen"(element2) {
      const [file] = element2.files;
      if (!file) return;
      const { hash } = location;
      try {
        const chosen = await photoFromFile(file);
        if (location.hash !== hash) return;
        picture = chosen;
        pictureProblem = "";
      } catch {
        pictureProblem = "We can’t open this one. Please try another photo.";
      }
      render();
    },
    async "practice-photo"(element2) {
      pictureProblem = "";
      picture = await photoFromDrawing(drawing("photos", `${catOf(element2).art}-0`, "Miso-0"));
      render();
    },
    "other-photo"() {
      picture = "";
      render();
    },
    "keep-photo"(element2) {
      const cat = catOf(element2);
      if (whyNotNow("photo")) {
        back();
        return;
      }
      const kept = keepPhoto(cat.id, picture);
      celebrate(cat, "photo");
      if (!kept) showNotice("This phone is full, so the photo is not kept. The voucher is yours.");
    },
    "check-code"(form) {
      const cat = catOf(form);
      const typed2 = form.elements.code.value.trim();
      if (whyNotNow("cat")) {
        back();
        return;
      }
      if (typed2 === baristaCode(cat)) {
        celebrate(cat, "cat");
        return;
      }
      codeProblem = typed2 ? "That code didn’t work. Ask for today’s." : "Hand the phone to the barista.";
      render();
      document.getElementById("code").select();
    }
  };

  // src/app/scripts/screens/following.js
  var STEPS = {
    dinein: ["received", "making", "done"],
    takeaway: ["received", "making", "done"],
    delivery: ["received", "making", "travelling", "done"]
  };
  var STEP_NAMES = {
    received: () => "We have it",
    making: () => "Being made",
    travelling: () => "On the way",
    done: ({ way: way2 }) => ({ dinein: "At your table", takeaway: "At the counter", delivery: "At your door" })[way2]
  };
  function orderTitle(order2) {
    const step = stepOf(order2);
    if (step === "cancelled") return "Cancelled";
    if (step === "done") {
      return { dinein: "Enjoy it", takeaway: "Ready at the counter", delivery: "It’s at your door" }[order2.way];
    }
    const time = whenText(order2.ready || order2.at);
    return {
      dinein: `With you around ${time}`,
      takeaway: `Ready at ${time}`,
      delivery: `At your door around ${time}`
    }[order2.way];
  }
  var where = (order2) => ({
    dinein: `Table ${order2.table}. No need to come and get it.`,
    takeaway: `${shop.address}. Say your name at the counter.`,
    delivery: `${order2.street}, ${shop.town}`
  })[order2.way];
  function pouring(order2) {
    if (!order2.starts) return "";
    const { passed, all: all2 } = secondsMaking(order2);
    return `--full:${Math.min(1, passed / all2)};animation-duration:${all2}s;animation-delay:${-passed}s`;
  }
  function making(order2) {
    const step = stepOf(order2);
    const [first, second] = order2.lines.map((line2) => ({ item: findItem(line2.id), line: line2 })).filter(({ item }) => item);
    const guard = cats.find(({ art: drawn }) => drawn === "Bean") || cats[0];
    return html`
    <div class="making is-${step}" aria-hidden="true">
      ${first && html`<span class="filling ${first.item.kind}">
          <span class="ghost">${itemArt(first.item, first.line.chosen)}</span>
          <span class="poured" style="${pouring(order2)}">${itemArt(first.item, first.line.chosen)}</span>
        </span>`}
      ${second && html`<span class="beside">${itemArt(second.item, second.line.chosen)}</span>`}
      ${lyingCat(guard)}
    </div>
    <span class="plank wide"></span>
  `;
  }
  function stepList(order2) {
    const steps2 = STEPS[order2.way];
    const at = steps2.indexOf(stepOf(order2));
    return html`
    <ol class="steps">
      ${steps2.map((step, index) => {
      const state2 = index < at || at === steps2.length - 1 ? "done" : index === at ? "now" : "";
      const time = step === "received" ? clockTime(order2.at) : step === "done" && at < index ? `about ${clockTime(order2.ready)}` : "";
      return html`
          <li class="${state2}" ${state2 === "now" ? "aria-current=step" : ""}>
            <i>${state2 === "done" && icon("tick")}</i><b>${STEP_NAMES[step](order2)}</b><span>${time}</span>
          </li>
        `;
    })}
    </ol>
  `;
  }
  function whileYouWait(order2) {
    if (order2.way !== "dinein" || whyNotNow("photo")) return null;
    const cat = cats.find((one) => !isDone(one, "photo"));
    if (!cat) return null;
    return html`
    <a class="wait" href="#/cats/${cat.id}">
      <span class="polaroid">${albumArt(cat, 0)}</span>
      <span class="grow">
        <h2>Is ${cat.name} around?</h2>
        <span
          >${photoTask(cat).title}, without flash, is $${photoTask(cat).off} off your next order from
          $${rules_default.offFrom}.</span
        >
      </span>
    </a>
  `;
  }
  function newLevel(order2) {
    const level = LEVELS.find(({ id }) => id === order2.newLevel);
    if (!level || order2.cancelled) return null;
    return html`
    <section class="new-level">
      ${art("decor", "stamp")}
      <div>
        <h2>You are ${level.name} now</h2>
        <p>${level.why} ${benefits(level)[0]}.</p>
      </div>
    </section>
  `;
  }
  var receipt = (order2) => html`
  <section class="receipt">
    <ul>
      ${order2.lines.map((line2) => {
    const item = findItem(line2.id);
    const details = item && choiceText(item, line2.chosen);
    return html`<li>
          <span
            >${line2.quantity > 1 && `${line2.quantity} × `}${nameOf(line2.id)}<small>${details}</small></span
          >
          <span>${exactMoney(line2.each * line2.quantity)}</span>
        </li>`;
  })}
      ${order2.nap > 0 && html`<li class="good"><span>Nap hour</span><span>−${exactMoney(order2.nap)}</span></li>`}
      ${order2.voucher && html`<li class="good"><span>${order2.voucher.from}</span><span>−${exactMoney(order2.voucher.off)}</span></li>`}
      ${order2.fee > 0 && html`<li><span>Delivery</span><span>${exactMoney(order2.fee)}</span></li>`}
      <li class="total"><span>Total</span><span>${exactMoney(order2.total)}</span></li>
    </ul>
  </section>
`;
  var notFound = () => html`${backBar("Order", "/card")}
    <p class="page">We can’t find this order on this phone.</p>`;
  var shownStep = "";
  function view3([id]) {
    const order2 = findOrder(id);
    if (!order2) return notFound();
    const step = stepOf(order2);
    shownStep = step;
    if (step === "cancelled") {
      return html`
      ${backBar("Cancelled", "/home")}
      <div class="page">
        <p>Nothing to pay. ${order2.voucher && "Your voucher is back on your card."}</p>
        ${receipt(order2)}
        <a class="button" href="#/order">See the menu</a>
      </div>
    `;
    }
    const isPast = !order2.starts;
    return html`
    <div class="following">
      <header class="scene">
        ${backBar(isPast ? dayMonth(order2.at) : orderTitle(order2), "/home")}
        <p class="soft">${where(order2)}</p>
        ${making(order2)}
      </header>
      ${!isPast && stepList(order2)}
      <div class="page tight">
        ${newLevel(order2)} ${whileYouWait(order2)} ${receipt(order2)}
        ${step === "received" && html`<button class="link danger" type="button" data-do="cancel-order" data-value="${id}">Cancel order</button>`}
        ${!isPast && step !== "done" && html`<p class="soft centred small">Practice order: nothing is sent, and time runs faster.</p>`}
      </div>
    </div>
  `;
  }
  function onTick([id]) {
    const order2 = findOrder(id);
    if (order2 && stepOf(order2) !== shownStep) render();
  }
  var following = { view: view3, tab: "order", onTick, isLive: true };
  var actions6 = {
    "cancel-order"(element2) {
      const order2 = findOrder(element2.dataset.value);
      const usedVoucher = Boolean(order2.voucher);
      const isCancelled = cancelOrder(order2);
      render();
      if (isCancelled) {
        showNotice(usedVoucher ? "Cancelled. Your voucher is back." : "Cancelled.", {
          action: "Undo",
          run() {
            undoCancel(order2);
            render();
          }
        });
      } else showNotice("It’s being made. Please ask at the counter.");
    }
  };

  // src/app/scripts/screens/home.js
  function headline() {
    if (isGuest()) return ["The cats are watching", "With a card, they come down to your sofa."];
    const moment2 = latestMoment();
    if (nearCats().length === cats.length) return ["Everyone is with you", "All the cats know you now."];
    if (!moment2) return ["Your sofa is free", nextCat()];
    const { cat, taskId } = moment2;
    return [
      taskId === "cat" ? `${cat.name} fell asleep beside you` : `${cat.name} came down to your sofa`,
      nextCat()
    ];
  }
  function nextCat() {
    const far = farCats();
    const cat = far[new Date(now()).getDate() % far.length];
    const { title: title2, off } = photoTask(cat);
    return html`Today ${cat.name} is watching you.
    <a class="link" href="#/cats/${cat.id}">${title2}: ${money(off)} off</a>`;
  }
  function usualBox() {
    const usual = usualOrder();
    if (!usual) return null;
    const names = usual.lines.map(({ id, chosen, quantity }) => {
      const item = findItem(id);
      const details = choiceText(item, chosen).toLowerCase();
      return `${quantity > 1 ? `${quantity} × ` : ""}${item.name}${details && ` with ${details}`}`;
    });
    return html`
    <section class="usual">
      <div class="pair">
        ${usual.lines.slice(0, 2).map(({ id, chosen }) => itemArt(findItem(id), chosen))}
      </div>
      <div class="words">
        <h2>${usual.isUsual ? "Your usual" : "Last time"}</h2>
        <p>${names.join(", ")}</p>
        ${usual.isShort && html`<p>The rest is not on the menu now.</p>`}
      </div>
      <button class="button small" type="button" data-do="order-again">
        ${exactMoney(costOf(usual.lines))} again
      </button>
    </section>
  `;
  }
  function newsLines() {
    const time = now();
    const { open, until, next } = openingAt(time, shop.hours);
    const { from, to, percent } = rules_default.napHour;
    const hour = (value) => clockTime(new Date(time).setHours(value, 0));
    const vouchers = isGuest() ? [] : usableVouchers();
    return [
      ...openOrders().map((order2) => ({
        text: orderTitle(order2),
        side: "Follow",
        link: `#/following/${order2.id}`,
        strong: true
      })),
      {
        text: open ? "Open today" : "Closed now",
        side: open ? `until ${clockTime(until)}` : next && `opens ${whenText(next)}`
      },
      {
        text: `Nap hour, ${percent}% off drinks here`,
        side: isNapHour(time) ? `until ${hour(to)}` : `${hour(from).replace(" pm", "")} to ${hour(to)}`
      },
      largeIsFree(myLevel().level, time) && {
        text: "Tuesday: the larger cup costs the same",
        side: "today"
      },
      ...vouchers.slice(0, 2).map((voucher) => ({
        text: voucherTitle(voucher),
        side: untilText(voucher),
        link: "#/card"
      }))
    ].filter(Boolean);
  }
  var line = ({ text, side, link, strong }) => link ? html`<li>
        <a href="${link}" class="${strong ? "strong" : ""}"><span>${text}</span><span>${side}</span></a>
      </li>` : html`<li><span>${text}</span><span>${side}</span></li>`;
  function view4() {
    const [title2, text] = headline();
    return html`
    <div class="home">
      <div class="room-frame">${room()}</div>
      <div class="page">
        <h1>${title2}</h1>
        <p class="soft">${text}</p>
        ${isGuest() ? html`
                <div class="button-pair">
                  <a class="button" href="#/welcome">Get my card</a>
                  <a class="button line" href="#/sign-in">Sign in</a>
                </div>
              ` : usualBox()}
        <ul class="rows">
          ${newsLines().map(line)}
        </ul>
        ${isPractising() && html`<button class="link" type="button" data-do="real-time">
            Practice time. Back to real time
          </button>`}
      </div>
    </div>
  `;
  }
  var home = { view: view4, tab: "home" };
  var actions7 = {
    "real-time"() {
      backToRealTime();
      render();
    },
    /** Fills the basket with the usual order. Things that were already in it stay. */
    "order-again"() {
      const usual = usualOrder();
      if (!me().basket.lines.length) {
        change((record) => {
          record.basket.lines = usual.lines;
        });
      } else {
        change((record) => {
          for (const line2 of usual.lines) {
            const same = record.basket.lines.find(
              ({ id, chosen }) => id === line2.id && JSON.stringify(chosen) === JSON.stringify(line2.chosen)
            );
            if (!same) record.basket.lines.push(line2);
          }
        });
      }
      go("/basket");
    }
  };

  // src/app/scripts/screens/item-sheet.js
  var draft = {};
  function readDraft([kind, value]) {
    const key = `${currentRoute().path} ${kind} ${value}`;
    if (draft.key === key) return;
    const line2 = kind === "line" ? me().basket.lines[Number(value)] : null;
    const item = findItem(line2 ? line2.id : value);
    draft = {
      key,
      item,
      line: line2,
      chosen: item && { ...defaultChoices(item), ...line2?.chosen },
      quantity: line2?.quantity || 1
    };
  }
  var cost = (chosen = draft.chosen) => priceOfOne(draft.item, chosen, { level: myLevel().level, time: madeAt() });
  var cups = ({ items }) => html`
  <fieldset class="cups">
    <legend class="hidden">Size</legend>
    ${items.map(
    ([name], index) => html`
        <label class="${index ? "large" : ""}">
          <input
            type="radio"
            name="size"
            value="${name}"
            data-change="draft-choice"
            ${draft.chosen.size === name ? "checked" : ""}
          />
          <span class="stand">${itemArt(draft.item)}</span>
          <span class="tag">${name} <b>${exactMoney(cost({ ...draft.chosen, size: name }))}</b></span>
        </label>
      `
  )}
  </fieldset>
`;
  var single = () => html`<div class="cups one"><span class="stand">${itemArt(draft.item, draft.chosen)}</span></div>`;
  var priceNote = (name, extra) => extra ? html`${name} <small>+${exactMoney(extra)}</small>` : name;
  function madeWith({ contains, facts }) {
    if (contains) {
      const names = contains.map(
        ([, name]) => draft.chosen.milk === "Oat milk" ? name.replace(/\bwhole milk\b/i, "oat milk") : name
      );
      return html`<p class="made">Made with ${names.join(", ")}.</p>`;
    }
    return html`<dl class="facts">
    ${facts.map(
      ([name, text]) => html`<div>
          <dt>${name}</dt>
          <dd>${text}</dd>
        </div>`
    )}
  </dl>`;
  }
  function view5(params) {
    readDraft(params);
    const { item, line: line2, chosen, quantity } = draft;
    if (!item) return null;
    const [sizes, ...others] = item.isDrink ? item.groups : [null, ...item.groups];
    const stays = item.dineInOnly && me().place.way !== "dinein";
    const freeLarge = item.isDrink && largeIsFree(myLevel().level, madeAt());
    return html`
    <button class="round close" type="button" data-do="close-sheet" aria-label="Close">
      ${icon("close")}
    </button>
    <div class="sheet-body">
      <div class="${item.kind === "product" ? "pink" : "blue"}">
        ${sizes ? cups(sizes) : single()}<span class="plank"></span>
      </div>
      <div class="sheet-words">
        <h1 id="sheet-title">${item.name}</h1>
        <p class="soft">${item.text}</p>
        ${freeLarge && html`<p class="good">Tuesday: the larger cup costs the same.</p>`}
        ${others.map(
      (group2) => segments(
        group2.id,
        group2.title,
        group2.items.map(([name, extra]) => [name, priceNote(name, extra)]),
        chosen[group2.id]
      )
    )}
        ${line2?.quantity > 1 && item.groups.length > 0 && !draft.isSplit && html`<button class="link" type="button" data-do="split-draft">Change only one of them</button>`}
        ${madeWith(item)}
      </div>
    </div>
    <footer class="sheet-foot">
      ${stays ? html`<p>Dine in only: he melts on the way.</p>` : html`
              ${stepper(quantity, { remove: Boolean(line2) && !draft.isSplit })}
              <button class="button wide" type="button" data-do="keep-draft">
                <span>${line2 ? quantity ? "Save" : "Remove" : "Add to basket"}</span>
                ${quantity > 0 && html`<span>${exactMoney(roundToCents(cost() * quantity))}</span>`}
              </button>
            `}
    </footer>
  `;
  }
  var itemSheet = { view: view5, onClose: () => draft = {} };
  function removeLine(line2) {
    const before = structuredClone(me().basket);
    setQuantity(line2, 0);
    if (!currentRoute().sheet) render();
    showNotice(`${findItem(line2.id).name} removed`, {
      action: "Undo",
      run() {
        change((record) => record.basket = before);
        render();
      },
      stays: true
    });
  }
  var actions8 = {
    "draft-choice"(element2) {
      draft.chosen[element2.name] = element2.value;
      render();
    },
    "draft-quantity"(element2) {
      draft.quantity = Math.min(
        draft.isSplit ? draft.line.quantity : MOST_OF_ONE,
        Math.max(draft.line && !draft.isSplit ? 0 : 1, draft.quantity + Number(element2.dataset.value))
      );
      render();
    },
    /** One of three lattes with oat milk: it becomes a line of its own. */
    "split-draft"() {
      Object.assign(draft, { isSplit: true, quantity: 1 });
      render();
    },
    "keep-draft"() {
      if (!draft.item) return;
      const { item, line: line2, chosen, quantity, isSplit } = draft;
      draft = {};
      back();
      if (isSplit) {
        setQuantity(line2, line2.quantity - quantity);
        addToBasket(item.id, chosen, quantity);
      } else if (line2 && !quantity) removeLine(line2);
      else if (line2) replaceLine(line2, { chosen, quantity });
      else {
        const fits = addToBasket(item.id, chosen, quantity);
        if (!fits) showNotice(`${MOST_OF_ONE} of one kind is the most for one order.`);
        else showNotice(`${quantity > 1 ? `${quantity} × ` : ""}${item.name} added`);
      }
    }
  };

  // src/app/scripts/screens/order.js
  var WAYS = [
    ["dinein", "Dine in", () => art("goods", "mug")],
    ["takeaway", "Take away", () => art("app", "to-go")],
    ["delivery", "Delivery", () => art("decor", "parcel")]
  ];
  var PANELS = {
    winter: "blue",
    spring: "pink",
    summer: "blue",
    autumn: "yellow",
    coffee: "yellow",
    tea: "green",
    food: "yellow",
    goods: "pink"
  };
  var wayPicker = () => html`
  <fieldset class="ways">
    <legend class="hidden">How would you like it?</legend>
    ${WAYS.map(
    ([way2, name, picture2]) => html`
        <label>
          <input
            type="radio"
            name="way"
            value="${way2}"
            data-change="choose-way"
            ${me().place.way === way2 ? "checked" : ""}
          />
          <span class="thing">${picture2()}</span>
          <span class="tag">${name}</span>
        </label>
      `
  )}
  </fieldset>
`;
  function deliveryFact() {
    const limit = freeDeliveryFrom(myLevel().level, shop.freeFrom);
    if (!deliveryFee(0)) return `Free, in ${shop.town} only`;
    return `${money(shop.fee)}${limit ? `, free from ${money(limit)}` : ""}. ${shop.town} only`;
  }
  function fact() {
    const { way: way2 } = me().place;
    const { open, next } = kitchen();
    if (!open && next) {
      return html`
      <span>${way2 === "takeaway" ? "Collect it when we open," : "We open at"} ${whenText(next)}</span>
      <button class="link" type="button" data-do="practice-time">Try it as at 2:20 pm</button>
    `;
    }
    return {
      dinein: html`<span>Brought to your table in about ${rules_default.minutes.dinein} minutes</span>`,
      takeaway: html`<span>Ready in about ${rules_default.minutes.takeaway} minutes, or later today</span>`,
      delivery: html`<span>${deliveryFact()}</span>`
    }[way2];
  }
  var WHY_NOT = "Dine in only: he melts";
  function shelfItem(item) {
    const stays = item.dineInOnly && me().place.way !== "dinein";
    return html`
    <li class="${stays ? "stays" : ""}">
      <button
        class="stand"
        type="button"
        data-do="open-item"
        data-value="${item.id}"
        aria-label="${item.name}, choices"
      >
        ${itemArt(item)}
      </button>
      <span class="plank"></span>
      <div class="under">
        <span class="name">${item.name}</span>
        ${stays ? html`<small>${WHY_NOT}</small>` : html`
                <button
                  class="price"
                  type="button"
                  data-do="quick-add"
                  data-value="${item.id}"
                  aria-label="Add ${item.name}, ${money(item.price)}"
                >
                  ${money(item.price)}<i>${icon("plus")}</i>
                </button>
              `}
      </div>
    </li>
  `;
  }
  var section = ({ id, name, items, early }) => html`
  <section class="board ${PANELS[id]}" id="part-${id}">
    <h2>${name}</h2>
    ${early && html`<p class="soft">A week early, for Lap members.</p>`}
    <ul class="shelf ${id === "goods" ? "three" : ""}">
      ${items.map(shelfItem)}
    </ul>
  </section>
`;
  function sections() {
    const all2 = menuSections(myLevel().level, now());
    if (me().place.way !== "delivery") return all2;
    return [...all2.filter(({ id }) => id === "goods"), ...all2.filter(({ id }) => id !== "goods")];
  }
  var cardFirst = () => html`
  <p class="note">To order, you need a card. It is free. <a class="link" href="#/welcome">Get my card</a></p>
`;
  function readyVoucher() {
    const voucher = usableVouchers().find(({ id }) => id === me().basket.voucher);
    if (!voucher) return null;
    const when = voucher.off ? `from ${money(rules_default.offFrom)}` : "just add it";
    return html`<p class="note good">${voucherTitle(voucher)} is ready, ${when}.</p>`;
  }
  function view6() {
    const parts = sections();
    const napping = me().place.way === "dinein" && isNapHour(now());
    return html`
    <div class="order">
      <header class="counter">
        <h1>Where will you have it?</h1>
        ${wayPicker()}
        <p class="fact">${fact()}</p>
      </header>
      <div class="page tight">${isGuest() ? cardFirst() : usualBox()}${readyVoucher()}</div>
      <nav class="parts" aria-label="Parts of the menu">
        ${parts.map(
      ({ id, name }) => html`
            <button type="button" data-do="jump" data-value="${id}">
              ${name.replace(" and others", "")}
            </button>
          `
    )}
      </nav>
      <div class="boards">
        ${napping && html`<p class="note">
            Nap hour until ${clockTime(new Date(now()).setHours(rules_default.napHour.to, 0))}:
            ${rules_default.napHour.percent}% off drinks here.
          </p>`}
        ${parts.map(section)}
      </div>
    </div>
  `;
  }
  function onScroll(screen2) {
    const line2 = screen2.querySelector(".parts").getBoundingClientRect().bottom + 40;
    const boards = [...screen2.querySelectorAll(".board")];
    const atEnd = screen2.scrollTop + screen2.clientHeight >= screen2.scrollHeight - 4;
    const passed = boards.filter((board) => board.getBoundingClientRect().top <= line2);
    const here = atEnd ? boards.at(-1) : passed.at(-1) || boards[0];
    for (const button of screen2.querySelectorAll(".parts button")) {
      const isHere = here.id === `part-${button.dataset.value}`;
      if (isHere && !button.hasAttribute("aria-current")) {
        const strip = button.parentElement;
        strip.scrollTo({ left: button.offsetLeft - strip.clientWidth / 2 + button.offsetWidth / 2 });
      }
      button.toggleAttribute("aria-current", isHere);
    }
  }
  var order = { view: view6, tab: "order", onScroll };
  function setWay(way2) {
    const before = me().place.way;
    change((record) => record.place.way = way2);
    const left = linesLeftHere();
    render();
    if (left.length && before === "dinein") {
      showNotice(`${findItem(left[0].id).name} stays here: he melts. We left him out.`, {
        action: "Undo",
        run: () => setWay(before),
        stays: true
      });
    }
  }
  var actions9 = {
    "choose-way": (element2) => setWay(element2.value),
    "open-item": (element2) => openSheet(`item/${element2.dataset.value}`),
    "quick-add"(element2) {
      const item = findItem(element2.dataset.value);
      if (item.kind === "product" && item.groups.length) {
        openSheet(`item/${item.id}`);
        return;
      }
      const chosen = defaultChoices(item);
      addToBasket(item.id, chosen);
      render();
      showNotice(
        `${item.name} added`,
        item.groups.length ? { action: "Choices", run: () => editLast(item, chosen) } : {}
      );
    },
    jump(element2) {
      const screen2 = document.getElementById("screen");
      const board = document.getElementById(`part-${element2.dataset.value}`);
      const bar = screen2.querySelector(".parts").offsetHeight;
      screen2.scrollTo({ top: board.offsetTop - bar - 8, behavior: "smooth" });
    },
    "practice-time"() {
      moveToAfternoon();
      render();
    }
  };
  function editLast(item, chosen) {
    const index = me().basket.lines.findIndex(
      (line2) => line2.id === item.id && JSON.stringify(line2.chosen) === JSON.stringify(chosen)
    );
    if (index >= 0) openSheet(`line/${index}`);
  }

  // src/app/scripts/main.js
  var TABS = [
    ["home", "Home"],
    ["order", "Order"],
    ["cats", "Cats"],
    ["card", "Card"]
  ];
  var SCREENS = {
    home,
    order,
    basket,
    following,
    cats: catsScreen,
    card: card2,
    moment,
    welcome,
    "sign-in": signIn2
  };
  var SHEETS = {
    item: { view: ([id]) => itemSheet.view(["item", id]), onClose: itemSheet.onClose },
    line: { view: ([index]) => itemSheet.view(["line", index]), onClose: itemSheet.onClose },
    voucher: voucherSheet,
    photo: photoSheet,
    code: codeSheet
  };
  var actions10 = {
    back: (element2) => back(element2.dataset.value),
    "close-sheet": () => back(),
    ...actions,
    ...actions2,
    ...actions7,
    ...actions9,
    ...actions8,
    ...actions3,
    ...actions6,
    ...actions5,
    ...actions4
  };
  var screen = byId("screen");
  var sheet = byId("sheet");
  var scrollOf = /* @__PURE__ */ new Map();
  var shownPath = "";
  var shownSheet = "";
  function screenFor({ name, params }) {
    if (name === "cats" && params.length) return catScreen;
    return Object.hasOwn(SCREENS, name) ? SCREENS[name] : home;
  }
  var SIGNS = ["id", "name", "value", "data-do", "data-value", "href", "aria-label"];
  var selectorOf = (element2) => SIGNS.filter((sign) => element2.getAttribute(sign) && !(sign === "value" && element2.type === "text")).map((sign) => `[${sign}="${CSS.escape(element2.getAttribute(sign))}"]`).join("");
  var focusOn = (root, selector) => (selector && root.querySelector(selector) || root).focus({ preventScroll: true });
  function keepFocus(root, draw3) {
    const focused = document.activeElement;
    const hadFocus = root.contains(focused) && focused !== root;
    const selector = hadFocus ? selectorOf(focused) : "";
    draw3();
    if (hadFocus) focusOn(root, selector);
  }
  var opener = "";
  function drawTabs(active) {
    const nav = byId("tabs");
    nav.hidden = !active;
    if (!active) return;
    nav.innerHTML = html`${TABS.map(
      ([id, name]) => html`<a href="#/${id}" ${id === active ? "aria-current=page" : ""}>${icon(id)}<span>${name}</span></a>`
    )}`;
  }
  function drawSheet(route) {
    const [name, ...params] = route.sheet || [];
    const kind = Object.hasOwn(SHEETS, name ?? "") ? SHEETS[name] : null;
    const content2 = kind?.view(params);
    if (!content2) {
      if (sheet.open) {
        sheet.close();
        focusOn(screen, opener);
      }
      SHEETS[shownSheet]?.onClose?.();
      shownSheet = "";
      return;
    }
    const top = sheet.querySelector(".sheet-body")?.scrollTop || 0;
    keepFocus(sheet, () => sheet.innerHTML = content2);
    if (!sheet.open) sheet.showModal();
    else sheet.querySelector(".sheet-body").scrollTop = top;
    shownSheet = name;
  }
  function draw2() {
    if (currentRoute().sheet && !sheet.open && screen.contains(document.activeElement)) {
      opener = selectorOf(document.activeElement);
    }
    collectGifts();
    forgetOldTable();
    const route = currentRoute();
    const current = screenFor(route);
    const isNew = route.path !== shownPath;
    if (isNew) {
      if (shownPath) scrollOf.set(shownPath, screen.scrollTop);
      hideNotice();
    }
    const top = isNew ? scrollOf.get(route.path) || 0 : screen.scrollTop;
    keepFocus(screen, () => screen.innerHTML = current.view(route.params));
    screen.scrollTop = top;
    shownPath = route.path;
    byId("basket-bar").innerHTML = html`${!current.isPlain && !current.isLive && basketBar()}`;
    drawTabs(current.isPlain ? null : current.tab);
    drawSheet(route);
    document.body.dataset.screen = route.name;
    const heading = screen.querySelector("h1")?.textContent.trim();
    document.title = heading ? `${heading} · Catnap` : "Catnap";
    if (isNew && !route.sheet) screen.focus({ preventScroll: true });
    if (isNew) current.onShow?.(screen);
    current.onScroll?.(screen);
  }
  var DOUBLE_TAP = { milliseconds: 450, pixels: 30 };
  var lastTap = null;
  function isSecondTap(event) {
    if (!event.detail) return false;
    const { timeStamp: time, clientX: x, clientY: y } = event;
    const isSame = lastTap?.address !== location.hash && time - lastTap?.time < DOUBLE_TAP.milliseconds && Math.hypot(x - lastTap.x, y - lastTap.y) < DOUBLE_TAP.pixels;
    if (!isSame) lastTap = { time, x, y, address: location.hash };
    return isSame;
  }
  function listen(root) {
    root.addEventListener(
      "click",
      (event) => {
        if (!isSecondTap(event)) return;
        event.preventDefault();
        event.stopPropagation();
      },
      { capture: true }
    );
    root.addEventListener("click", (event) => {
      const element2 = event.target.closest("[data-do]");
      if (element2 && !element2.disabled) actions10[element2.dataset.do](element2);
    });
    for (const type of ["change", "input"]) {
      root.addEventListener(type, (event) => {
        const element2 = event.target.closest(`[data-${type}]`);
        if (element2) actions10[element2.dataset[type]](element2);
      });
    }
    root.addEventListener("submit", (event) => {
      event.preventDefault();
      const form = event.target;
      actions10[form.dataset.submit](form);
    });
  }
  var isTyping = () => document.activeElement?.matches("input:not([type=radio]), select");
  function start() {
    listen(document);
    onNavigate(draw2);
    startNavigation();
    screen.addEventListener("scroll", () => screenFor(currentRoute()).onScroll?.(screen), { passive: true });
    sheet.addEventListener("cancel", (event) => {
      event.preventDefault();
      back();
    });
    sheet.addEventListener("click", (event) => {
      if (event.target === sheet) back();
    });
    addEventListener("storage", () => {
      reload();
      render();
    });
    let minute = (/* @__PURE__ */ new Date()).getMinutes();
    setInterval(() => {
      const route = currentRoute();
      screenFor(route).onTick?.(route.params);
      if (minute === (/* @__PURE__ */ new Date()).getMinutes() || isTyping() || route.sheet) return;
      minute = (/* @__PURE__ */ new Date()).getMinutes();
      render();
    }, 1e3);
    if (!location.hash && isGuest()) history.replaceState(null, "", "#/welcome");
    render();
    if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
      navigator.serviceWorker.register("app-worker.js").catch(() => {
      });
    }
  }
  start();
})();
