(() => {
  // src/shared/dom.js
  var byId = (id) => document.getElementById(id);
  var selectAll = (selector, root = document) => [...root.querySelectorAll(selector)];
  function create(tag, { on = {}, data = {}, ...props } = {}, ...children) {
    const element2 = document.createElement(tag);
    for (const [name, value] of Object.entries(props)) {
      if (name in element2) element2[name] = value;
      else element2.setAttribute(name, value);
    }
    for (const [event, handler] of Object.entries(on)) element2.addEventListener(event, handler);
    Object.assign(element2.dataset, data);
    element2.append(...children);
    return element2;
  }
  function createSvg(tag, attributes = {}, text = "") {
    const element2 = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (const [name, value] of Object.entries(attributes)) element2.setAttribute(name, value);
    element2.textContent = text;
    return element2;
  }

  // src/shared/money.js
  var money = (amount) => "$" + (Number.isInteger(amount) ? amount : amount.toFixed(2));
  var exactMoney = (amount) => "$" + amount.toFixed(2);
  var roundToCents = (amount) => Math.round(amount * 100) / 100;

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
  var EVERYDAY_SECTIONS = ["coffee", "tea", "food"];
  var SAFE_PICTURE = /^(uploads\/[a-f0-9]{32}\.(webp|png|jpg)|data:image\/(png|jpeg|webp);base64,[\w+/=]+)$/;
  var safePicture = (url) => SAFE_PICTURE.test(url || "") ? url : "";
  var findProduct = (id) => products.find((product) => product.id === id);
  var findCat = (id) => cats.find((cat) => cat.id === id) || cats[0];
  function optionGroups({ choice, extra }) {
    const groups = [];
    if (choice.items.length) groups.push({ title: choice.title, names: choice.items.map(([name]) => name) });
    if (extra.items.length) groups.push({ title: extra.title, names: extra.items });
    return groups;
  }
  function unitPrice(product, options) {
    const priced = product.choice.items.find(([name]) => name === options[0]);
    return priced ? priced[1] : product.price;
  }
  var deliveryFee = (itemsTotal) => !shop.fee || shop.freeFrom && itemsTotal >= shop.freeFrom ? 0 : shop.fee;

  // src/test-accounts.json
  var test_accounts_default = {
    member: { name: "Sam", email: "sam@example.com", favouriteCat: "Peach" },
    admin: { email: "admin@example.com", password: "sleepy-cats-2026" }
  };

  // src/shared/season.js
  var DECEMBER = 11;
  var SEASONS = ["winter", "spring", "summer", "autumn"];
  var month = () => (/* @__PURE__ */ new Date()).getMonth();
  var isDecember = () => month() === DECEMBER;
  function seasonNow(setting) {
    const isChristmas2 = setting === "christmas" || setting === "auto" && isDecember();
    if (isChristmas2) return { isChristmas: isChristmas2, season: "winter" };
    const byDate = SEASONS[Math.floor((month() + 1) % 12 / 3)];
    return { isChristmas: isChristmas2, season: setting === "auto" ? byDate : setting };
  }

  // src/shop/scripts/members/members.js
  var MEMBERS_KEY = "catnap-members-v2";
  var TEST_MEMBER = test_accounts_default.member;
  var isCard = (card) => Boolean(card) && typeof card.name === "string" && Array.isArray(card.usedVouchers);
  function readState() {
    const saved = readStored(MEMBERS_KEY);
    const cards = Object.entries(saved?.cards || {}).filter(([, card]) => isCard(card));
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
  function markVoucherUsed(code) {
    currentMember().usedVouchers.push(code);
    save();
  }

  // src/shop/scripts/basket/vouchers.js
  var VOUCHERS = {
    PURR10: {
      description: "10% off your items",
      discount: (itemsTotal) => Math.round(itemsTotal * 10) / 100
    },
    NAPTIME: {
      description: "Free delivery",
      freeDelivery: true
    },
    XMAS5: {
      description: "$5 off from $30, this December",
      discount: () => 5,
      minimum: 30,
      decemberOnly: true
    }
  };
  var inSeason = (code) => !VOUCHERS[code].decemberOnly || isDecember();
  var currentVouchers = () => Object.keys(VOUCHERS).filter(inSeason);
  var unusedVouchers = () => currentVouchers().filter((code) => !currentMember().usedVouchers.includes(code));
  function voucherProblem(code, itemsTotal) {
    const voucher2 = VOUCHERS[code];
    if (!voucher2) return "We don’t know this code. Check the spelling.";
    if (!inSeason(code)) return "This one only works in December.";
    if (currentMember().usedVouchers.includes(code)) return "You have already used this voucher.";
    if (voucher2.minimum && itemsTotal < voucher2.minimum) {
      return `Add ${money(voucher2.minimum - itemsTotal)} more to use ${code}.`;
    }
    if (voucher2.freeDelivery && deliveryFee(itemsTotal) === 0) {
      return "Delivery is already free, so keep this one for later.";
    }
    return "";
  }

  // src/shop/scripts/windows/window.js
  var closingStep = false;
  var openWindowExists = () => Boolean(document.querySelector("dialog[open]"));
  var isWindowStep = () => Boolean(window.history.state?.window);
  var isClosingWindow = () => closingStep;
  function addWindowStep() {
    try {
      window.history.pushState({ window: true }, "");
    } catch {
    }
  }
  function openWindow(dialog3) {
    if (!isWindowStep()) addWindowStep();
    dialog3.showModal();
  }
  var closeAllWindows = () => selectAll("dialog[open]").forEach((dialog3) => dialog3.close());
  function removeWindowStep() {
    if (openWindowExists() || !isWindowStep()) return;
    closingStep = true;
    window.history.back();
    setTimeout(() => closingStep = false, 600);
  }
  function afterHistoryStep() {
    if (closingStep) {
      closingStep = false;
      if (openWindowExists()) addWindowStep();
    } else if (!isWindowStep()) {
      closeAllWindows();
    }
  }
  function closeOnOutsideClick(dialog3) {
    dialog3.addEventListener("click", (event) => {
      if (event.target !== dialog3) return;
      const box = dialog3.getBoundingClientRect();
      const inside = event.clientX >= box.left && event.clientX <= box.right && event.clientY >= box.top && event.clientY <= box.bottom;
      if (!inside) dialog3.close();
    });
  }
  function startWindows() {
    try {
      window.history.scrollRestoration = "manual";
    } catch {
    }
    window.addEventListener("popstate", afterHistoryStep);
    for (const dialog3 of selectAll("dialog")) dialog3.addEventListener("close", removeWindowStep);
    window.addEventListener("load", () => setTimeout(removeWindowStep));
  }

  // src/shop/scripts/pages/patterns.js
  var CLEARANCE = 29;
  var ATTEMPTS = 5e3;
  var TEXT_AND_DRAWINGS = ".cat, b, small, .menu-group h2, .shelf svg, .plank, .price-tag, .badge";
  var DRAWINGS = "svg, .plank, .price-tag, .badge";
  function randomFrom(seed) {
    let state2 = seed;
    const next = () => (state2 = state2 * 16807 % 2147483647) / 2147483647;
    next();
    return next;
  }
  function areasToAvoid(panel, frame) {
    const boxesOf = (element2) => {
      if (element2.matches(DRAWINGS)) return [...element2.getClientRects()];
      const range = document.createRange();
      range.selectNodeContents(element2);
      return [...range.getClientRects()];
    };
    return selectAll(TEXT_AND_DRAWINGS, panel).flatMap(boxesOf).map((box) => ({
      left: box.left - frame.left - CLEARANCE,
      top: box.top - frame.top - CLEARANCE,
      right: box.right - frame.left + CLEARANCE,
      bottom: box.bottom - frame.top + CLEARANCE
    }));
  }
  function drawPattern(pattern, index) {
    const frame = pattern.getBoundingClientRect();
    if (!frame.width) return;
    const panel = pattern.parentNode;
    const random = randomFrom(index + 7);
    const avoid = areasToAvoid(panel, frame);
    const gap = Number(pattern.dataset.gap) * (frame.width < 861 ? 0.72 : 1);
    const defs = pattern.querySelector("defs");
    const shape = defs.querySelector(`[data-season=${panel.dataset.season}]`) || defs.firstElementChild;
    selectAll(":scope > g", pattern).forEach((old) => old.remove());
    const placed = [];
    for (let attempt = 0; attempt < ATTEMPTS; attempt += 1) {
      const x = random() * frame.width;
      const y = random() * frame.height;
      const covers = avoid.some((area) => x > area.left && x < area.right && y > area.top && y < area.bottom);
      if (covers || placed.some((other) => Math.hypot(other.x - x, other.y - y) < gap)) continue;
      placed.push({ x, y });
      const angle = (random() * 90 - 45).toFixed();
      const scale = (0.85 + random() * 0.3).toFixed(2);
      const copy = shape.cloneNode(true);
      copy.setAttribute(
        "transform",
        `translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${angle}) scale(${scale})`
      );
      pattern.append(copy);
    }
  }
  var drawPatterns = () => selectAll(".pattern").forEach(drawPattern);
  function startPatterns() {
    let drawnAt = 0;
    window.addEventListener("resize", () => {
      if (window.innerWidth === drawnAt) return;
      drawnAt = window.innerWidth;
      drawPatterns();
    });
    document.fonts.ready.then(drawPatterns);
  }

  // src/shop/scripts/pages/router.js
  var TITLES = {
    home: "Catnap Coffee",
    menu: "Menu | Catnap Coffee",
    store: "Store | Catnap Coffee",
    about: "About us | Catnap Coffee"
  };
  var scrollPositions = {};
  var currentPage = "home";
  var scrollPosition = 0;
  var startAtTop = false;
  function goTo(page) {
    if (isClosingWindow()) {
      setTimeout(() => goTo(page), 20);
      return;
    }
    startAtTop = true;
    if (window.location.hash === `#${page}`) showPage();
    else if (isWindowStep()) window.location.replace(`#${page}`);
    else window.location.hash = page;
  }
  function showPage({ moveFocus = true } = {}) {
    const requested = window.location.hash.slice(1);
    const page = Object.hasOwn(TITLES, requested) ? requested : "home";
    if (page !== currentPage) {
      closeAllWindows();
      scrollPositions[currentPage] = scrollPosition;
    }
    currentPage = page;
    selectAll(".view").forEach((view) => view.hidden = view.dataset.view !== page);
    selectAll("nav a").forEach((link) => {
      if (link.hash === `#${page}`) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    });
    document.title = TITLES[page];
    drawPatterns();
    window.scrollTo({ top: startAtTop ? 0 : scrollPositions[page] || 0, behavior: "instant" });
    if (moveFocus) document.querySelector(`[data-view=${page}] h1`).focus({ preventScroll: true });
    scrollPosition = window.scrollY;
    startAtTop = false;
  }
  function followLink(event) {
    if (event.ctrlKey || event.metaKey || event.shiftKey) return;
    const link = event.target.closest('a[href^="#"]');
    if (!link) return;
    event.preventDefault();
    goTo(link.hash.slice(1));
  }
  function startRouter() {
    window.addEventListener("scroll", () => scrollPosition = window.scrollY, { passive: true });
    window.addEventListener("hashchange", () => showPage());
    document.addEventListener("click", followLink);
    showPage({ moveFocus: false });
  }

  // src/shop/scripts/validation.js
  var EMAIL = /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)*\.[^\s@.]{2,}$/;
  var emailProblem = (email) => EMAIL.test(email) ? "" : "Check the email. It should look like name@example.com.";
  function setError(fieldId, ...message) {
    const text = message.filter(Boolean);
    byId(`${fieldId}-error`).replaceChildren(...text);
    if (text.length) byId(fieldId).setAttribute("aria-invalid", "true");
    else byId(fieldId).removeAttribute("aria-invalid");
  }
  function createValidator(rules) {
    const fields = Object.keys(rules);
    const isRight = (field) => {
      const problem = rules[field](byId(field).value.trim());
      setError(field, problem);
      return !problem;
    };
    for (const field of fields) {
      byId(field).addEventListener("input", () => {
        if (byId(`${field}-error`).textContent) isRight(field);
      });
    }
    return {
      /** True when everything is right. Otherwise the first wrong field gets the focus. */
      check() {
        const wrong = fields.filter((field) => !isRight(field));
        if (wrong.length) byId(wrong[0]).focus();
        return !wrong.length;
      },
      clear: () => fields.forEach((field) => setError(field))
    };
  }

  // src/shared/drawings.js
  var copies = 0;
  function copyDrawing(source, colours = []) {
    copies += 1;
    let markup = source.outerHTML.replace(/(\bid="|url\(#)([\w-]+?)(?:--\d+)?(?=["&)])/g, `$1$2--${copies}`);
    for (const [from, to] of colours) markup = markup.replaceAll(from, to);
    const holder = document.createElement("div");
    holder.innerHTML = markup;
    return holder.firstElementChild;
  }
  var findDrawing = (kind, name) => byId(`drawing-${kind}-${name}`);
  function drawing(kind, name, fallback) {
    const template = findDrawing(kind, name) || findDrawing(kind, fallback);
    return template && copyDrawing(template.content.firstElementChild);
  }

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
  function framedPhoto(url, { view, x = 0, y = 0, width, height, corner = 0, className = "" }) {
    const box = { x, y, width, height };
    const picture = createSvg("svg", {
      viewBox: `0 0 ${view[0]} ${view[1]}`,
      "aria-hidden": "true",
      class: className
    });
    const clip = createSvg("clipPath", { id: "photo" });
    clip.append(createSvg("rect", { ...box, rx: corner }));
    picture.append(
      clip,
      createSvg("image", {
        href: url,
        ...box,
        preserveAspectRatio: "xMidYMid slice",
        "clip-path": "url(#photo)"
      })
    );
    return copyDrawing(picture);
  }
  function itemPicture(item, kind, fallback) {
    const url = safePicture(item.image);
    return url ? framedPhoto(url, { view: [200, 236], x: 24, y: 46, width: 152, height: 180, corner: 14 }) : drawing(kind, item.art, fallback);
  }
  var dishPicture = (dish) => itemPicture(dish, "menu", "latte");
  var productPicture = (product, options = []) => copyDrawing(itemPicture(product, "goods", "mug"), PRODUCT_COLOURS[options[0]]);
  function pictureLabels(dish) {
    const template = findDrawing("menu", dish.art);
    const sameRecipe = template && template.dataset.ingredients === JSON.stringify(dish.contains);
    return sameRecipe && !safePicture(dish.image) ? JSON.parse(template.dataset.labels || "[]") : [];
  }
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

  // src/shop/scripts/members/member-card.js
  var pageCard = () => document.querySelector(".club .member-card");
  var chosenFavourite = () => document.querySelector("[name=favourite]:checked").value;
  function awakeFace(cat) {
    const face = catFace(cat);
    face.setAttribute("class", "awake");
    return face;
  }
  function renderCard() {
    const member = currentMember();
    const cat = findCat(member ? member.favouriteCat : chosenFavourite());
    byId("card-name").textContent = member ? member.name : byId("join-name").value.trim() || "Your name";
    byId("card-favourite").textContent = cat.name;
    byId("card-status").textContent = member ? "Member" : "Regular";
    byId("card-face").replaceChildren(awakeFace(cat));
    pageCard().classList.toggle("is-member", Boolean(member));
  }
  function copyOfCard() {
    const card = pageCard().cloneNode(true);
    for (const id of ["card-name", "card-favourite", "card-status", "card-face"]) {
      card.querySelector(`#${id}`).removeAttribute("id");
    }
    return copyDrawing(card);
  }
  function renderAccountButtons() {
    const member = currentMember();
    for (const button of selectAll(".account-button")) {
      button.querySelector(".account-label").textContent = member ? member.name : "Sign in";
      button.ariaLabel = member ? `Your card, ${member.name}` : "Sign in, or continue as a guest";
      button.querySelector(".account-face").replaceChildren(...member ? [awakeFace(findCat(member.favouriteCat))] : []);
    }
  }

  // src/shop/scripts/basket/basket.js
  var BASKET_KEY = "catnap-basket-v2";
  var MAX_EACH = 10;
  var basket = { lines: [], voucher: "" };
  var unknownLines = [];
  var notice = "";
  var priceNow = ({ productId, options }) => unitPrice(findProduct(productId), options);
  function isStillSold(line) {
    const { productId, options, quantity } = line || {};
    const product = findProduct(productId);
    if (!product || !(quantity > 0 && quantity <= MAX_EACH) || !Array.isArray(options)) return false;
    const groups = optionGroups(product);
    return options.length === groups.length && groups.every((group, i) => group.names.includes(options[i]));
  }
  function updatePrices(lines2) {
    const changed = /* @__PURE__ */ new Set();
    for (const line of lines2) {
      const price = priceNow(line);
      if (line.price !== void 0 && line.price !== price) {
        const name = [findProduct(line.productId).name, line.options[0]].filter(Boolean).join(", ");
        changed.add(`${name} is now ${money(price)}.`);
      }
      line.price = price;
    }
    return changed.size ? `A price has changed. ${[...changed].join(" ")}` : "";
  }
  function reloadBasket({ fromOtherTab = false } = {}) {
    const saved = readStored(BASKET_KEY);
    const savedLines = Array.isArray(saved?.lines) ? saved.lines : [];
    basket = {
      lines: savedLines.filter(isStillSold),
      voucher: Object.hasOwn(VOUCHERS, saved?.voucher) ? saved.voucher : ""
    };
    const priceNotice = updatePrices(basket.lines);
    if (fromOtherTab) {
      unknownLines = savedLines.filter((line) => !isStillSold(line));
      return;
    }
    if (basket.lines.length < savedLines.length) {
      addNotice("We took out something that we no longer sell that way.");
    }
    addNotice(priceNotice);
  }
  var saveBasket = () => store(BASKET_KEY, { ...basket, lines: [...basket.lines, ...unknownLines] });
  var lines = () => basket.lines;
  var voucher = () => basket.voucher;
  var itemCount = () => basket.lines.reduce((count, line) => count + line.quantity, 0);
  var lineTotal = (line) => line.quantity * priceNow(line);
  var currentNotice = () => notice;
  var addNotice = (text) => notice = [notice, text].filter(Boolean).join(" ");
  var clearNotice = () => notice = "";
  function totals() {
    const items = roundToCents(basket.lines.reduce((sum, line) => sum + lineTotal(line), 0));
    const used = VOUCHERS[basket.voucher];
    const discount = used?.discount ? Math.min(items, used.discount(items)) : 0;
    const delivery = used?.freeDelivery ? 0 : deliveryFee(items);
    return { items, discount, delivery, total: roundToCents(items + delivery - discount) };
  }
  var countOf = (productId) => basket.lines.filter((line) => line.productId === productId).reduce((count, line) => count + line.quantity, 0);
  var mostFor = (line) => Math.max(line.quantity, MAX_EACH - countOf(line.productId) + line.quantity);
  function addToBasket(productId, options, quantity) {
    const alreadyThere = countOf(productId);
    if (alreadyThere + quantity > MAX_EACH) return alreadyThere;
    const same = basket.lines.find(
      (line) => line.productId === productId && line.options.join() === options.join()
    );
    if (same) same.quantity += quantity;
    else {
      const line = { productId, options: [...options], quantity };
      basket.lines.push({ ...line, price: priceNow(line) });
    }
    saveBasket();
    return 0;
  }
  function setQuantity(line, quantity) {
    line.quantity = quantity;
    saveBasket();
  }
  function removeLine(line) {
    basket.lines = basket.lines.filter((other) => other !== line);
    saveBasket();
  }
  function emptyBasket() {
    const before = { basket, unknownLines };
    unknownLines = [];
    basket = { lines: [], voucher: "" };
    saveBasket();
    return before;
  }
  function restoreBasket(before) {
    ({ basket, unknownLines } = before);
    saveBasket();
  }
  function takeOutOrdered() {
    basket = { lines: [], voucher: "" };
    notice = "";
    saveBasket();
  }
  function removeVoucher() {
    basket.voucher = "";
    saveBasket();
  }
  function applyVoucher(typed) {
    const code = typed.trim().toUpperCase();
    const problem = code ? voucherProblem(code, totals().items) : "Type a code, or choose one below.";
    if (!problem) {
      basket.voucher = code;
      saveBasket();
    }
    return problem;
  }
  var problemNow = (code) => voucherProblem(code, totals().items);
  function dropUnfitVoucher() {
    const code = basket.voucher;
    if (!code) return "";
    const member = currentMember();
    if (member && !problemNow(code)) return "";
    basket.voucher = "";
    return member && basket.lines.length ? code : "";
  }

  // src/shop/scripts/basket/delivery-form.js
  var PHONE_CHARACTERS = /^[+(\d][\d\s().-]*$/;
  var TWO_LETTERS = /\p{L}{2}/u;
  function addressProblem(address) {
    if (!address) return "Tell us where to bring it.";
    const complete = /\d/.test(address) && TWO_LETTERS.test(address.normalize("NFC"));
    return complete ? "" : "Add the house number and the street.";
  }
  function phoneProblem(phone) {
    if (!phone) return "The driver needs a number to call.";
    const digits = phone.replace(/\D/g, "").length;
    const possible = PHONE_CHARACTERS.test(phone) && digits >= 8 && digits <= 15;
    return possible ? "" : "Check the number. Use 8 to 15 digits.";
  }
  var form = byId("delivery-form");
  var validator = createValidator({
    "delivery-name": (name) => name ? "" : "Tell us who it is for.",
    "delivery-address": addressProblem,
    "delivery-phone": phoneProblem
  });
  function clearDeliveryForm() {
    form.reset();
    validator.clear();
  }
  function openForm() {
    showBasket("delivery");
    const name = byId("delivery-name");
    if (!name.value) name.value = currentMember()?.name || "";
    name.focus();
  }
  function placeOrder(event) {
    event.preventDefault();
    if (!lines().length) {
      showBasket();
      return;
    }
    if (!validator.check()) return;
    const chosen = voucher();
    renderBasket();
    if (chosen && !voucher()) {
      showBasket();
      return;
    }
    const name = byId("delivery-name").value.trim();
    const address = byId("delivery-address").value.trim();
    const phone = byId("delivery-phone").value.trim();
    const total = byId("sum-total").textContent;
    byId("order-thanks").textContent = `${name}, your order comes to ${total}. In a real shop, we would bring it to ${address} tomorrow, and call ${phone} on the way.`;
    if (chosen) markVoucherUsed(chosen);
    takeOutOrdered();
    renderBasket();
    form.reset();
    showBasket("done");
    byId("order-close").focus();
  }
  function startDeliveryForm() {
    byId("basket-continue").addEventListener("click", openForm);
    byId("delivery-back").addEventListener("click", () => {
      showBasket();
      byId("basket-continue").focus();
    });
    form.addEventListener("submit", placeOrder);
  }

  // src/shop/scripts/season.js
  var { isChristmas, season } = seasonNow(shop.season);
  var seasonName = isChristmas ? "Christmas" : season;

  // src/shop/scripts/windows/detail.js
  var ROOMY_VIEW = "-30 6 260 232";
  var closeDetail = () => byId("detail").close();
  function openDetail({ name, text, note, picture, body, className = "" }) {
    const dialog3 = byId("detail");
    dialog3.className = className;
    byId("detail-name").textContent = name;
    byId("detail-text").textContent = text;
    byId("detail-price").textContent = note;
    byId("detail-picture").replaceChildren(picture);
    byId("detail-body").replaceChildren(...body);
    openWindow(dialog3);
    dialog3.querySelector(".detail-layout").scrollTop = 0;
  }
  var factList = (rows) => create(
    "ul",
    { className: "facts" },
    ...rows.map(
      ([label, text]) => label ? create("li", {}, create("span", { textContent: label }), create("span", { textContent: text })) : create("li", { className: "plain", textContent: text })
    )
  );
  var textList = (tag, className, texts) => create(tag, { className }, ...texts.map((text) => create("li", { textContent: text })));
  function startDetail() {
    byId("detail-close").addEventListener("click", closeDetail);
    closeOnOutsideClick(byId("detail"));
  }

  // src/shop/scripts/windows/dish.js
  var LABEL_X = 168;
  var LABEL_WIDTH = 16;
  var LINE_HEIGHT = 13;
  var VIEW_WITH_LABELS = "0 14 272 226";
  function wrapWords(text, width) {
    const lines2 = [""];
    for (const word of text.split(" ")) {
      const longer = `${lines2.at(-1)} ${word}`.trim();
      if (longer.length > width) lines2.push(word);
      else lines2[lines2.length - 1] = longer;
    }
    return lines2;
  }
  function callout({ x, y, text }, index) {
    const group = createSvg("g", { class: "callout", style: `--n:${index}` });
    group.append(
      createSvg("path", { class: "callout-line", d: `M${x} ${y}H164` }),
      createSvg("circle", { cx: x, cy: y, r: 1.8, fill: "#fff", stroke: "#8b8175", "stroke-width": 0.8 })
    );
    const lines2 = wrapWords(text, LABEL_WIDTH);
    lines2.forEach((line, i) => {
      const lineY = y + 3.6 + (i - (lines2.length - 1) / 2) * LINE_HEIGHT;
      group.append(createSvg("text", { x: LABEL_X, y: lineY }, line));
    });
    return group;
  }
  function openDish(dish) {
    const labels = pictureLabels(dish);
    const picture = dishPicture(dish);
    picture.setAttribute("viewBox", labels.length ? VIEW_WITH_LABELS : ROOMY_VIEW);
    picture.append(...labels.map(callout));
    const body = [create("h3", { textContent: "What’s in it" }), factList(dish.contains)];
    if (dish.steps.length) {
      body.push(create("h3", { textContent: "How we make it" }), textList("ol", "steps", dish.steps));
    }
    openDetail({ name: dish.name, text: dish.text, note: exactMoney(dish.price), picture, body });
  }

  // src/shop/scripts/stepper.js
  function stepper({ value, max, label, onChange }) {
    let current = value;
    const output = create("output");
    const button = (text, ariaLabel, change) => create("button", {
      type: "button",
      textContent: text,
      ariaLabel,
      on: {
        click: () => {
          current += change;
          update();
          onChange(current);
        }
      }
    });
    const fewer = button("−", `One fewer ${label}`, -1);
    const more = button("+", `One more ${label}`, 1);
    function update() {
      output.textContent = current;
      fewer.disabled = current <= 1;
      more.disabled = current >= max;
    }
    update();
    return create("div", { className: "stepper" }, fewer, output, more);
  }

  // src/shop/scripts/windows/product.js
  function optionField(group, index, onChoose) {
    const choice = (name, position) => create(
      "label",
      {},
      create("input", {
        type: "radio",
        name: `option-${index}`,
        checked: position === 0,
        on: { change: () => onChoose(name) }
      }),
      create("span", { textContent: name })
    );
    return create(
      "fieldset",
      { className: "option" },
      create("legend", { textContent: group.title }),
      create("div", {}, ...group.names.map(choice))
    );
  }
  function openProduct(product) {
    const groups = optionGroups(product);
    const options = groups.map((group) => group.names[0]);
    let quantity = 1;
    const picture = () => {
      const drawing2 = productPicture(product, options);
      drawing2.setAttribute("viewBox", ROOMY_VIEW);
      return drawing2;
    };
    const choose = (index, name) => {
      options[index] = name;
      byId("detail-price").textContent = money(unitPrice(product, options));
      byId("detail-picture").replaceChildren(picture());
    };
    const message = create("p", { className: "hint", role: "status" });
    const add = () => {
      const alreadyThere = addToBasket(product.id, options, quantity);
      if (alreadyThere) {
        message.textContent = `We send up to ${MAX_EACH} of each. You already have ${alreadyThere} in your basket.`;
        message.scrollIntoView({ block: "nearest" });
        return;
      }
      renderBasket();
      closeDetail();
      showBasket();
    };
    openDetail({
      name: product.name,
      text: product.text,
      note: money(unitPrice(product, options)),
      picture: picture(),
      className: "for-product",
      body: [
        factList(product.facts),
        ...groups.map((group, index) => optionField(group, index, (name) => choose(index, name))),
        create(
          "div",
          { className: "buy-row" },
          stepper({ value: 1, max: MAX_EACH, label: product.name, onChange: (value) => quantity = value }),
          create("button", {
            type: "button",
            className: "button",
            textContent: "Add to basket",
            on: { click: add }
          })
        ),
        message
      ]
    });
  }

  // src/shop/scripts/pages/shelves.js
  var ON_HOME = 4;
  var MOST_LOVED = 3;
  function fillList(id, items) {
    const list = byId(id);
    list.replaceChildren(...items);
    list.dataset.count = items.length;
  }
  var hideWhenEmpty = (id, selector, items) => byId(id).closest(selector).hidden = !items.length;
  function shelfItem(item, picture, { price, rosette, action }) {
    const plank = create("span", { className: "plank" });
    if (price) plank.append(create("i", { className: "price-tag", textContent: price }));
    const parts = [
      picture,
      ...rosette ? [create("span", { className: "rosette" }, drawing("decor", "rosette"))] : [],
      plank,
      create("b", { textContent: item.name }),
      create("small", { textContent: item.text })
    ];
    return create("li", {}, create(action.tag, action.props, ...parts));
  }
  var opens = (data, open) => ({
    tag: "button",
    props: { type: "button", "aria-haspopup": "dialog", data, on: { click: open } }
  });
  var dishItem = (dish, { price = exactMoney(dish.price), rosette = false } = {}) => shelfItem(dish, dishPicture(dish), {
    price,
    rosette,
    action: opens({ dish: dish.id }, () => openDish(dish))
  });
  var pricesOf = ({ choice, price }) => choice.items.length ? choice.items.map(([, optionPrice]) => optionPrice) : [price];
  var lowestPrice = (product) => Math.min(...pricesOf(product));
  function productItem(product, show) {
    const lowest = lowestPrice(product);
    const varies = pricesOf(product).some((price) => price !== lowest);
    return shelfItem(product, productPicture(product), {
      price: (varies ? "from " : "") + show(lowest),
      action: opens({ product: product.id }, () => openProduct(product))
    });
  }
  var productLink = (product) => shelfItem(product, productPicture(product), { action: { tag: "a", props: { href: "#store" } } });
  function fillEveryday() {
    for (const section of EVERYDAY_SECTIONS) {
      const items = dishes.filter((dish) => dish.section === section);
      fillList(
        `${section}-list`,
        items.map((dish) => dishItem(dish, { rosette: Boolean(dish.loved) }))
      );
      hideWhenEmpty(`${section}-list`, ".menu-group", items);
    }
    const everyday = dishes.filter((dish) => EVERYDAY_SECTIONS.includes(dish.section));
    hideWhenEmpty("coffee-list", ".section", everyday);
    const loved = everyday.filter((dish) => dish.loved).sort((a, b) => a.loved - b.loved).slice(0, MOST_LOVED);
    fillList(
      "loved-list",
      loved.map((dish) => dishItem(dish))
    );
    byId("loved-list").closest(".menu-card").classList.toggle("alone", !loved.length);
  }
  function fillSeason() {
    const drinks = dishes.filter((dish) => dish.section === season);
    document.documentElement.classList.toggle("xmas", isChristmas);
    for (const id of ["home-season", "menu-season"]) {
      byId(id).dataset.season = season;
      hideWhenEmpty(id, ".section", drinks);
    }
    fillList(
      "home-season-list",
      drinks.slice(0, ON_HOME).map((dish) => dishItem(dish, { price: "" }))
    );
    fillList(
      "menu-season-list",
      drinks.map((dish) => dishItem(dish))
    );
    byId("home-season-title").textContent = `Our ${seasonName} drinks`;
    byId("menu-season-title").textContent = `${seasonName[0].toUpperCase()}${seasonName.slice(1)} drinks`;
    byId("menu-season-text").textContent = `Only here this ${seasonName}.`;
  }
  function fillStore() {
    const onHome = products.slice(0, ON_HOME);
    const show = products.map(lowestPrice).every(Number.isInteger) ? money : exactMoney;
    fillList(
      "store-list",
      products.map((product) => productItem(product, show))
    );
    fillList("home-goods-list", onHome.map(productLink));
    hideWhenEmpty("home-goods-list", ".section", onHome);
    if (!products.length) {
      byId("store-list").after(
        create("p", { textContent: "Nothing to deliver today. Please come back soon." })
      );
    }
  }
  function fillShelves() {
    fillEveryday();
    fillSeason();
    fillStore();
  }

  // src/shop/scripts/members/join-form.js
  var form2 = byId("join-form");
  var validator2 = createValidator({
    "join-name": (name) => name ? "" : "Tell us what to write on the card.",
    "join-email": (email) => email ? emailProblem(email) : "We need an email for your free drink."
  });
  var favouriteOption = (cat, index) => create(
    "label",
    {},
    create("input", {
      type: "radio",
      name: "favourite",
      id: `favourite-${index}`,
      value: cat.id,
      defaultChecked: index === 0
    }),
    create("span", {}, catFace(cat), cat.name)
  );
  function offerSignIn(email) {
    const signInstead = create("button", {
      type: "button",
      className: "text-button",
      textContent: "Sign in instead",
      on: { click: () => openAccount({ email }) }
    });
    setError("join-email", "This email already has a card.", signInstead);
    byId("join-email").focus();
  }
  function join(event) {
    event.preventDefault();
    if (!validator2.check()) return;
    const email = tidyEmail(byId("join-email").value);
    if (isMember(email)) {
      offerSignIn(email);
      return;
    }
    addMember(email, byId("join-name").value.trim(), new FormData(form2).get("favourite"));
    enterAs(email);
    form2.reset();
    byId("joined-title").focus();
  }
  function clearJoinForm() {
    form2.reset();
    validator2.clear();
  }
  function renderJoinSection() {
    const member = currentMember();
    form2.hidden = Boolean(member);
    byId("joined").hidden = !member;
    byId("joined-action").textContent = lines().length ? "Use a voucher in your basket" : "Use a voucher in the store";
    if (!member) return;
    byId("joined-title").textContent = `Welcome, ${member.name}`;
    byId("joined-text").textContent = `${findCat(member.favouriteCat).name} gave you the first stamp.`;
  }
  function startJoinForm() {
    fillList("favourite-list", cats.map(favouriteOption));
    form2.addEventListener("input", renderCard);
    form2.addEventListener("submit", join);
    byId("joined-action").addEventListener("click", () => lines().length ? showBasket() : goTo("store"));
  }

  // src/shop/scripts/members/session.js
  function renderMember() {
    renderAccountButtons();
    renderJoinSection();
    renderCard();
  }
  function forgetTypedDetails() {
    clearDeliveryForm();
    clearJoinForm();
  }
  function enterAs(email) {
    const previous = signedInEmail();
    if (previous && previous !== email) forgetTypedDetails();
    signIn(email);
    renderMember();
    renderBasket();
  }
  function leave() {
    forgetTypedDetails();
    removeVoucher();
    signOut();
    renderMember();
    renderBasket();
  }

  // src/shop/scripts/members/account-window.js
  var dialog = byId("account");
  var returnToBasket = false;
  var close = () => dialog.close();
  function voucherRow(code, member) {
    const used = member.usedVouchers.includes(code);
    return create(
      "li",
      { className: used ? "used" : "" },
      create("b", { textContent: code }),
      create("span", { textContent: used ? "Used" : VOUCHERS[code].description })
    );
  }
  function openAccount({ email = "", thenBasket = false } = {}) {
    returnToBasket = thenBasket;
    const member = currentMember();
    byId("account-title").textContent = member ? `Hello, ${member.name}` : "Come on in";
    byId("account-guest").hidden = Boolean(member);
    byId("account-member").hidden = !member;
    byId("sign-in-email").value = email;
    setError("sign-in-email");
    if (member) {
      byId("account-card").replaceChildren(copyOfCard());
      byId("account-vouchers").replaceChildren(...currentVouchers().map((code) => voucherRow(code, member)));
    }
    openWindow(dialog);
    byId(member ? "account-close" : "sign-in-email").focus();
  }
  function signInProblem(email) {
    if (!email) return "Type the email you joined with.";
    if (emailProblem(email)) return emailProblem(email);
    return isMember(email) ? "" : "No card has this email yet. You can join for free below.";
  }
  function submitSignIn(event) {
    event.preventDefault();
    const email = tidyEmail(byId("sign-in-email").value);
    const problem = signInProblem(email);
    setError("sign-in-email", problem);
    if (problem) {
      byId("sign-in-email").focus();
      return;
    }
    enterAs(email);
    finish();
  }
  function finish() {
    close();
    if (returnToBasket) {
      showBasket();
      return;
    }
    const focused = document.activeElement;
    if (focused === document.body || !focused.offsetParent) {
      document.querySelector(".view:not([hidden]) .account-button").focus();
    }
  }
  function goToJoinForm() {
    const email = tidyEmail(byId("sign-in-email").value);
    if (email && !emailProblem(email) && !isMember(email)) byId("join-email").value = email;
    close();
    goTo("about");
    setTimeout(() => {
      byId("join-name").scrollIntoView({ block: "center", behavior: "instant" });
      byId("join-name").focus({ preventScroll: true });
    }, 80);
  }
  var closeAccount = close;
  function startAccountWindow() {
    for (const button of document.querySelectorAll(".account-button")) {
      button.addEventListener("click", () => openAccount());
    }
    closeOnOutsideClick(dialog);
    byId("account-close").addEventListener("click", close);
    byId("sign-in-form").addEventListener("submit", submitSignIn);
    byId("sign-in-test").addEventListener("click", () => {
      byId("sign-in-email").value = test_accounts_default.member.email;
      setError("sign-in-email");
      byId("sign-in-email").focus();
    });
    byId("guest-button").addEventListener("click", finish);
    byId("account-join").addEventListener("click", goToJoinForm);
    byId("sign-out").addEventListener("click", () => {
      leave();
      close();
    });
  }

  // src/shop/scripts/basket/basket-window.js
  var VIEWS = {
    empty: { element: "basket-empty", title: "Your basket" },
    items: { element: "basket-full", title: "Your basket" },
    delivery: { element: "delivery-form", title: "Delivery" },
    done: { element: "order-done", title: "Thank you" }
  };
  var dialog2 = byId("basket");
  var scroller = dialog2.querySelector(".basket-inner");
  var currentView = "empty";
  var cleared = null;
  var refused = null;
  function showBasket(requested = "items") {
    currentView = requested === "items" && !lines().length ? "empty" : requested;
    for (const [name, { element: element2 }] of Object.entries(VIEWS)) byId(element2).hidden = name !== currentView;
    if (currentView !== "empty") cleared = null;
    byId("basket-title").textContent = VIEWS[currentView].title;
    byId("basket-clear").hidden = currentView !== "items";
    byId("basket-undo").hidden = !cleared;
    byId("basket-empty-text").textContent = cleared ? "All cleared. Only the cat is left." : "Only a cat in here so far.";
    const notice2 = currentNotice();
    byId("basket-notice").textContent = notice2;
    byId("basket-notice").hidden = !notice2;
    if (notice2) saveBasket();
    if (!dialog2.open) {
      forgetRefused();
      openWindow(dialog2);
    }
    scroller.scrollTop = 0;
  }
  function forgetRefused() {
    refused = null;
    setError("voucher-code");
  }
  function renderRefused() {
    if (!refused) return;
    const problem = currentMember() && !voucher() && problemNow(refused.code);
    if (problem) setError("voucher-code", refused.start + problem);
    else forgetRefused();
  }
  function basketLine(line) {
    const product = findProduct(line.productId);
    const picture = productPicture(product, line.options);
    picture.setAttribute("class", "line-picture");
    picture.setAttribute("viewBox", "20 14 160 220");
    const remove = () => {
      removeLine(line);
      renderBasket();
      showBasket();
      byId("basket-close").focus();
    };
    const changeQuantity = (quantity) => {
      const pressed = document.activeElement.ariaLabel;
      setQuantity(line, quantity);
      renderBasket();
      focusStepper(pressed);
    };
    return create(
      "li",
      {},
      picture,
      create(
        "div",
        {},
        create("b", { textContent: product.name }),
        create("small", { textContent: line.options.join(", ") })
      ),
      create("span", { className: "line-price", textContent: money(lineTotal(line)) }),
      create(
        "div",
        { className: "line-controls" },
        stepper({
          value: line.quantity,
          max: mostFor(line),
          label: [product.name, ...line.options].join(", "),
          onChange: changeQuantity
        }),
        create("button", {
          type: "button",
          className: "text-button",
          textContent: "Remove",
          ariaLabel: `Remove ${product.name}`,
          on: { click: remove }
        })
      )
    );
  }
  function focusStepper(label) {
    const pressed = selectAll("#basket-lines .stepper button").find((button) => button.ariaLabel === label);
    if (!pressed) byId("basket-close").focus();
    else if (!pressed.disabled) pressed.focus();
    else pressed.parentNode.querySelector("button:not(:disabled)").focus();
  }
  function voucherChip(code) {
    return create(
      "button",
      {
        type: "button",
        "aria-pressed": String(code === voucher()),
        data: { code },
        on: {
          click: () => {
            tryVoucher(code);
            document.querySelector(`#voucher-list [data-code="${code}"]`)?.focus();
          }
        }
      },
      create("b", { textContent: code }),
      create("span", { textContent: VOUCHERS[code].description })
    );
  }
  function renderTotals() {
    const { items, discount, delivery, total } = totals();
    const whole = [items, discount, delivery, total].every(Number.isInteger);
    const show = whole ? money : exactMoney;
    const code = voucher();
    byId("sum-items").textContent = show(items);
    byId("sum-delivery").textContent = delivery ? show(delivery) : "Free";
    byId("sum-total").textContent = show(total);
    byId("delivery-total").textContent = show(total);
    byId("sum-voucher").hidden = !code;
    byId("sum-voucher-code").textContent = code;
    byId("sum-discount").textContent = VOUCHERS[code]?.freeDelivery ? "Free delivery" : `−${show(discount)}`;
    byId("free-delivery-hint").textContent = delivery && shop.freeFrom ? `Add ${money(shop.freeFrom - items)} more for free delivery.` : "";
  }
  function renderVouchers() {
    const member = currentMember();
    byId("voucher-guest").hidden = Boolean(member);
    byId("voucher-form").hidden = !member;
    byId("voucher-list").replaceChildren(...member ? unusedVouchers().map(voucherChip) : []);
  }
  function renderButton() {
    const count = itemCount();
    byId("basket-count").hidden = !count;
    byId("basket-count").textContent = count;
    byId("basket-button").ariaLabel = count ? `Open the basket, ${count} ${count > 1 ? "items" : "item"}` : "Open the basket, empty";
  }
  function renderBasket({ save: save2 = true } = {}) {
    const hadVoucher = Boolean(voucher());
    const dropped = dropUnfitVoucher();
    const start = `${dropped} was taken off. `;
    if (dropped && dialog2.open) refused = { code: dropped, start };
    else if (dropped) addNotice(start + problemNow(dropped));
    if (hadVoucher && !voucher() && save2 && dialog2.open) saveBasket();
    renderRefused();
    byId("basket-lines").replaceChildren(...lines().map(basketLine));
    renderTotals();
    renderVouchers();
    renderButton();
    renderJoinSection();
  }
  function tryVoucher(code) {
    const problem = applyVoucher(code);
    if (problem) {
      refused = { code: code.trim().toUpperCase(), start: "" };
      setError("voucher-code", problem);
      return;
    }
    forgetRefused();
    byId("voucher-code").value = "";
    renderBasket();
  }
  function clearAll() {
    cleared = emptyBasket();
    renderBasket();
    showBasket();
    byId("basket-undo").focus();
  }
  function putEverythingBack() {
    restoreBasket(cleared);
    renderBasket();
    showBasket();
    byId("basket-clear").focus();
  }
  function refreshFromOtherTab() {
    const focused = document.activeElement;
    const label = byId("basket-lines").contains(focused) && focused.ariaLabel;
    const position = scroller.scrollTop;
    renderBasket({ save: false });
    const emptied = !lines().length;
    if (dialog2.open && currentView !== "done" && (currentView !== "delivery" || emptied)) showBasket();
    scroller.scrollTop = position;
    if (!label) return;
    const same = selectAll("#basket-lines button").find(
      (button) => button.ariaLabel === label && !button.disabled
    );
    (same || byId("basket-close")).focus();
  }
  function closeAndShop() {
    dialog2.close();
    goTo("store");
  }
  function startBasketWindow() {
    reloadBasket();
    const onClick = (id, action) => byId(id).addEventListener("click", action);
    onClick("basket-button", () => {
      renderBasket();
      showBasket();
    });
    onClick("basket-close", () => dialog2.close());
    onClick("basket-clear", clearAll);
    onClick("basket-undo", putEverythingBack);
    onClick("basket-shop", closeAndShop);
    onClick("order-close", closeAndShop);
    onClick("voucher-remove", () => {
      removeVoucher();
      renderBasket();
      byId("voucher-code").focus();
    });
    onClick("voucher-sign-in", () => {
      dialog2.close();
      openAccount({ thenBasket: true });
    });
    byId("voucher-code").addEventListener("input", forgetRefused);
    byId("voucher-form").addEventListener("submit", (event) => {
      event.preventDefault();
      tryVoucher(byId("voucher-code").value);
    });
    dialog2.addEventListener("close", clearNotice);
    dialog2.addEventListener("click", (event) => {
      if (event.target === dialog2 && event.clientX < dialog2.getBoundingClientRect().left) dialog2.close();
    });
  }

  // src/shop/scripts/other-tabs.js
  function followOtherTabs() {
    window.addEventListener("storage", ({ key }) => {
      const clearedAll = key === null;
      if (!clearedAll && key !== BASKET_KEY && key !== MEMBERS_KEY) return;
      const previous = signedInEmail();
      reloadMembers();
      const changedPerson = signedInEmail() !== previous;
      if (previous && changedPerson) forgetTypedDetails();
      reloadBasket({ fromOtherTab: true });
      renderMember();
      refreshFromOtherTab();
      if (changedPerson) closeAccount();
    });
  }

  // src/shop/scripts/pages/hero.js
  var PLAY = "M3 1l10 6-10 6z";
  var PAUSE = "M2 1h3.5v12H2zM8.5 1H12v12H8.5z";
  function startHero() {
    const button = byId("hero-pause");
    button.addEventListener("click", () => {
      const paused = byId("hero").classList.toggle("still");
      button.setAttribute("aria-label", paused ? "Play the moving picture" : "Pause the moving picture");
      button.querySelector("path").setAttribute("d", paused ? PLAY : PAUSE);
    });
  }

  // src/shop/scripts/pages/preview.js
  function showPreviewedItem() {
    if (!previewItemId) return;
    const id = CSS.escape(previewItemId);
    document.fonts.ready.then(() => {
      document.querySelector(
        `.view:not([hidden]) :is([data-dish="${id}"], [data-product="${id}"], [data-cat="${id}"])`
      )?.scrollIntoView({ block: "center", behavior: "instant" });
    });
  }

  // src/shop/scripts/windows/cat-profile.js
  function albumPhotos(cat) {
    const filled = cat.photos.map((photo, index) => ({ ...photo, index })).filter((photo) => safePicture(photo.image) || photo.text);
    return filled.length ? filled : [{ image: cat.image, text: cat.name, index: 0 }];
  }
  function album(cat) {
    const photos = albumPhotos(cat);
    const captions = photos.map((photo) => photo.text).filter(Boolean);
    return create(
      "div",
      {
        className: "album",
        role: "img",
        ariaLabel: `Pictures of ${cat.name}: ${captions.join(", ")}`,
        data: { count: photos.length }
      },
      ...photos.map(
        (photo) => create(
          "figure",
          {},
          albumPicture(cat, photo.image, photo.index),
          create("figcaption", { textContent: photo.text })
        )
      )
    );
  }
  function openCatProfile(cat) {
    openDetail({
      name: cat.name,
      text: cat.job,
      note: cat.age,
      picture: album(cat),
      className: "for-cat",
      body: [
        factList([
          ["Breed", cat.breed],
          ["Loves", cat.loves]
        ]),
        create("h3", { textContent: "Before you say hello" }),
        textList("ul", "visitor-notes", cat.notes)
      ]
    });
  }

  // src/shop/scripts/pages/shop-details.js
  function deliveryTerms() {
    if (!shop.fee) return `We deliver in ${shop.town} for free.`;
    const free = shop.freeFrom ? `, or free from ${money(shop.freeFrom)}` : "";
    return `We deliver in ${shop.town} for ${money(shop.fee)}${free}.`;
  }
  var hoursRow = ([days, times]) => create("span", {}, `${days} `, create("b", { textContent: times }));
  var storyItem = ([year, text]) => create("li", {}, create("b", { textContent: year }), create("p", { textContent: text }));
  var badge = (cat) => create(
    "li",
    {},
    create(
      "button",
      {
        type: "button",
        className: "badge",
        ariaLabel: `Meet ${cat.name}, ${cat.job}`,
        "aria-haspopup": "dialog",
        data: { cat: cat.id },
        on: { click: () => openCatProfile(cat) }
      },
      create("span", { className: "badge-clip" }),
      create("span", { className: "badge-face" }, catPortrait(cat)),
      create("b", { textContent: cat.name }),
      create("span", { className: "badge-job", textContent: cat.job }),
      create("small", { textContent: cat.line })
    )
  );
  function fillPhotos() {
    byId("hero-photo").alt = shop.heroAlt;
    if (safePicture(shop.heroImage)) {
      byId("hero-photo").src = shop.heroImage;
      selectAll(".breathing-cat, .steam").forEach((layer) => layer.remove());
      byId("hero-pause").hidden = true;
    }
    for (const photo of selectAll(".room")) {
      photo.alt = shop.roomAlt;
      if (safePicture(shop.roomImage)) photo.src = shop.roomImage;
    }
  }
  function fillShopDetails() {
    for (const element2 of selectAll("[data-text]")) element2.textContent = shop[element2.dataset.text];
    byId("delivery-terms").textContent = deliveryTerms();
    fillList("opening-hours", shop.hours.map(hoursRow));
    byId("footer-hours").textContent = shop.hours.map((row) => row.join(", ")).join(" · ");
    fillList("story-list", shop.story.map(storyItem));
    fillList("cat-list", cats.map(badge));
    fillPhotos();
  }

  // src/shop/scripts/main.js
  fillShelves();
  fillShopDetails();
  startWindows();
  startDetail();
  startBasketWindow();
  startDeliveryForm();
  startAccountWindow();
  startJoinForm();
  renderMember();
  renderBasket();
  followOtherTabs();
  startHero();
  startPatterns();
  startRouter();
  showPreviewedItem();
})();
