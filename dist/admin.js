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

  // src/admin/scripts/session/api.js
  var KEPT = "Your changes are still here";
  var ApiError = class extends Error {
    constructor(reason, { advice = "", status } = {}) {
      super(advice ? `${reason} ${advice}` : reason);
      this.reason = reason;
      this.status = status;
    }
  };
  async function callApi(method, path, data) {
    const body = data instanceof Blob ? data : JSON.stringify(data || {});
    let response;
    try {
      response = await fetch(`api/${path}`, { method, body: method === "GET" ? void 0 : body });
    } catch {
      throw new ApiError("The server does not answer.", { advice: `${KEPT}, so try again.` });
    }
    const answer = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new ApiError(answer.error || "Something went wrong. Try again.", { status: response.status });
    }
    return answer;
  }
  var signedOutError = () => new ApiError("You are signed out, so nothing was saved.", { advice: `${KEPT}.` });

  // src/test-accounts.json
  var test_accounts_default = {
    member: { name: "Sam", email: "sam@example.com", favouriteCat: "Peach" },
    admin: { email: "admin@example.com", password: "sleepy-cats-2026" }
  };

  // src/admin/scripts/session/session.js
  var DEMO_KEY = "catnap-admin-demo";
  var { email: testEmail, password: testPassword } = test_accounts_default.admin;
  var demo = {
    signedInHere: false,
    // for browsers that do not allow storage
    isSignedIn() {
      try {
        return this.signedInHere || sessionStorage.getItem(DEMO_KEY) === "yes";
      } catch {
        return this.signedInHere;
      }
    },
    set(signedIn) {
      this.signedInHere = signedIn;
      try {
        if (signedIn) sessionStorage.setItem(DEMO_KEY, "yes");
        else sessionStorage.removeItem(DEMO_KEY);
      } catch {
      }
    }
  };
  async function isSignedIn() {
    if (!hasServer) return demo.isSignedIn();
    const me = await callApi("GET", "me").catch(() => ({}));
    return Boolean(me.signedIn);
  }
  async function signIn(email2, password2) {
    if (hasServer) {
      await callApi("POST", "login", { email: email2, password: password2 });
      return;
    }
    if (email2.trim().toLowerCase() !== testEmail || password2 !== testPassword) {
      throw new Error("That email or password is not right.");
    }
    demo.set(true);
  }
  async function signOut() {
    if (hasServer) await callApi("POST", "logout");
    else demo.set(false);
  }

  // src/admin/scripts/session/sign-in-again.js
  var dialog = byId("relogin");
  var error = byId("relogin-error");
  var waiting = null;
  function ask() {
    return new Promise((resolve, reject) => {
      byId("relogin-password").value = "";
      error.textContent = "";
      dialog.showModal();
      byId(byId("relogin-email").value ? "relogin-password" : "relogin-email").focus();
      byId("relogin-form").onsubmit = async (event) => {
        event.preventDefault();
        try {
          await signIn(byId("relogin-email").value, byId("relogin-password").value);
        } catch (failure) {
          error.textContent = failure.message;
          return;
        }
        dialog.onclose = null;
        dialog.close();
        resolve();
      };
      byId("relogin-cancel").onclick = () => dialog.close();
      dialog.onclose = () => reject(signedOutError());
    });
  }
  function signInAgain() {
    waiting ||= ask().finally(() => waiting = null);
    return waiting;
  }
  async function withSignIn(work) {
    try {
      return await work();
    } catch (failure) {
      if (failure.status !== 401) throw failure;
      await signInAgain();
      return withSignIn(work);
    }
  }

  // src/admin/scripts/values.js
  var copy = (value) => structuredClone(value);
  var getAt = (object, path) => path.split(".").reduce((part, key) => part[key], object);
  function setAt(object, path, value) {
    const keys = path.split(".");
    const last = keys.pop();
    keys.reduce((part, key) => part[key], object)[last] = value;
  }

  // src/admin/scripts/content/store.js
  var content = !hasServer && readDemoContent() || copy(pageContent);
  var getContent = () => content;
  function saveInBrowser(next) {
    next.rev = (next.rev || 1) + 1;
    try {
      localStorage.setItem(DEMO_CONTENT_KEY, JSON.stringify(next));
    } catch (error3) {
      if (error3.name === "QuotaExceededError") {
        throw new Error("This demo has no more room for pictures. Remove one first.");
      }
    }
    return next;
  }
  async function saveContent(next) {
    content = hasServer ? await withSignIn(() => callApi("PUT", "content", next)) : saveInBrowser(next);
  }
  async function changeLatest(change) {
    try {
      await saveContent(change(content));
    } catch (error3) {
      if (error3.status !== 409 && error3.status !== 400) throw error3;
      content = await callApi("GET", "content");
      await saveContent(change(content));
    }
  }
  function resetDemo() {
    try {
      localStorage.removeItem(DEMO_CONTENT_KEY);
    } catch {
    }
    content = copy(pageContent);
  }

  // src/shared/season.js
  var DECEMBER = 11;
  var SEASONS = ["winter", "spring", "summer", "autumn"];
  var month = () => (/* @__PURE__ */ new Date()).getMonth();
  var isDecember = () => month() === DECEMBER;
  function seasonNow(setting) {
    const isChristmas = setting === "christmas" || setting === "auto" && isDecember();
    if (isChristmas) return { isChristmas, season: "winter" };
    const byDate = SEASONS[Math.floor((month() + 1) % 12 / 3)];
    return { isChristmas, season: setting === "auto" ? byDate : setting };
  }

  // src/admin/scripts/busy.js
  var saving = false;
  var isSaving = () => saving;
  async function whileSaving(work) {
    if (saving) return void 0;
    const focused = document.activeElement;
    const buttons = [byId("editor-save"), ...selectAll("#pages-form .primary")];
    const setSaving = (value) => {
      saving = value;
      byId("app").inert = value;
      byId("editor").inert = value;
      for (const button of buttons) button.textContent = value ? "Saving…" : "Save";
    };
    setSaving(true);
    try {
      return await work();
    } finally {
      setSaving(false);
      if (focused?.isConnected) focused.focus();
    }
  }

  // src/shared/money.js
  var money = (amount) => "$" + (Number.isInteger(amount) ? amount : amount.toFixed(2));
  var exactMoney = (amount) => "$" + amount.toFixed(2);

  // src/admin/scripts/content/kinds.js
  var EVERYDAY_SECTIONS = { coffee: "Coffee", tea: "Tea and more", food: "Something to eat" };
  var SEASON_SECTIONS = {
    winter: "Winter and Christmas",
    spring: "Spring",
    summer: "Summer",
    autumn: "Autumn"
  };
  var SECTIONS = { ...EVERYDAY_SECTIONS, ...SEASON_SECTIONS };
  var SHOW = {
    type: "check",
    path: "show",
    label: "Show in the shop",
    help: "Untick it when it is sold out."
  };
  var NAME = { type: "text", path: "name", label: "Name", max: 60 };
  function productPrice(product) {
    const prices = product.choice.items.map(([, price]) => price);
    if (!prices.length) return money(product.price);
    const varies = new Set(prices).size > 1;
    return (varies ? "from " : "") + money(Math.min(...prices));
  }
  var catPhoto = (index) => [
    {
      type: "picture",
      path: `photos.${index}.image`,
      label: `Photo ${index + 1}`,
      maxSide: 700,
      drawingOf: (cat) => ["photos", `${cat.art}-${index}`],
      isLeftOut: (cat) => !cat.photos[index].text.trim()
    },
    {
      type: "text",
      path: `photos.${index}.text`,
      label: `Words under photo ${index + 1}`,
      max: 40,
      optional: true,
      help: "With no picture and no words, this photo is left out."
    }
  ];
  var KINDS = {
    menu: {
      tab: "Menu",
      one: "dish",
      page: "menu",
      help: "Dishes and drinks at the café. A season’s drinks show only in that season.",
      groups: SECTIONS,
      subtitle: (dish) => dish.text,
      price: (dish) => exactMoney(dish.price),
      blank: () => ({
        name: "",
        text: "",
        section: "coffee",
        price: 0,
        art: "latte",
        image: "",
        loved: 0,
        show: true,
        contains: [["", ""]],
        steps: []
      }),
      fields: [
        SHOW,
        NAME,
        {
          type: "text",
          path: "text",
          label: "Short text",
          max: 80,
          help: "A few words under the name, such as “Cold, no milk”."
        },
        {
          type: "pair",
          fields: [
            { type: "select", path: "section", label: "Section", options: SECTIONS },
            { type: "number", path: "price", label: "Price in dollars" }
          ]
        },
        { type: "picture", path: "image", label: "Picture", maxSide: 900, choosesDrawing: true },
        {
          type: "rows",
          path: "contains",
          label: "What’s in it",
          columns: [
            { name: "Amount", narrow: true, max: 80, optional: true },
            { name: "Ingredient", max: 300 }
          ],
          min: 1,
          max: 12,
          addLabel: "Add an ingredient",
          help: "Name every ingredient. Guests check this for allergies."
        },
        {
          type: "rows",
          path: "steps",
          label: "How you make it",
          columns: [{ name: "Step", max: 300 }],
          min: 0,
          max: 8,
          addLabel: "Add a step",
          help: "You can leave this out."
        },
        {
          type: "select",
          path: "loved",
          isNumber: true,
          label: "Most loved",
          options: { 0: "No", 1: "First", 2: "Second", 3: "Third" },
          help: "Three places at the top of the menu page. Seasonal drinks are left out."
        }
      ]
    },
    goods: {
      tab: "Store",
      one: "product",
      page: "store",
      help: "Products that you deliver. The first four also show on the home page.",
      subtitle: (product) => product.text,
      price: productPrice,
      blank: () => ({
        name: "",
        text: "",
        price: 0,
        art: "mug",
        image: "",
        show: true,
        facts: [],
        choice: { title: "", items: [] },
        extra: { title: "", items: [] }
      }),
      fields: [
        SHOW,
        NAME,
        { type: "text", path: "text", label: "Short text", max: 80 },
        { type: "picture", path: "image", label: "Picture", maxSide: 900, choosesDrawing: true },
        {
          type: "number",
          path: "price",
          label: "Price in dollars",
          isHidden: (product) => product.choice.items.length > 0
          // each size has its own price
        },
        {
          type: "rows",
          path: "choice.items",
          label: "Sizes or colours",
          titlePath: "choice.title",
          titleLabel: "What do they choose? Such as Size, or Colour",
          columns: [
            { name: "Choice", max: 40 },
            { name: "Price", narrow: true, isPrice: true }
          ],
          min: 0,
          max: 8,
          addLabel: "Add a choice",
          help: "Each one has its own price."
        },
        {
          type: "rows",
          path: "extra.items",
          label: "A second choice, at no extra cost",
          titlePath: "extra.title",
          titleLabel: "What do they choose? Such as Grind",
          columns: [{ name: "Choice", max: 40 }],
          min: 0,
          max: 8,
          addLabel: "Add a choice"
        },
        {
          type: "rows",
          path: "facts",
          label: "Details",
          columns: [
            { name: "Label", narrow: true, max: 80 },
            { name: "Text", max: 300 }
          ],
          min: 0,
          max: 8,
          addLabel: "Add a detail"
        }
      ]
    },
    cats: {
      tab: "Cats",
      one: "cat",
      page: "about",
      help: "The staff on the About us page.",
      subtitle: (cat) => cat.job,
      price: () => "",
      blank: () => ({
        name: "",
        job: "",
        line: "",
        breed: "",
        age: "",
        loves: "",
        notes: [""],
        art: "Miso",
        image: "",
        photos: [0, 1, 2].map(() => ({ image: "", text: "" }))
      }),
      fields: [
        {
          type: "pair",
          fields: [
            { type: "text", path: "name", label: "Name", max: 30 },
            { type: "text", path: "job", label: "Job", max: 40 }
          ]
        },
        { type: "text", path: "line", label: "Short text", max: 80 },
        {
          type: "pair",
          fields: [
            { type: "text", path: "breed", label: "Breed", max: 60 },
            { type: "text", path: "age", label: "Age", max: 30 }
          ]
        },
        { type: "text", path: "loves", label: "Loves", max: 120 },
        {
          type: "rows",
          path: "notes",
          label: "Before you say hello",
          columns: [{ name: "Note for visitors", max: 200 }],
          min: 1,
          max: 6,
          addLabel: "Add a note"
        },
        { type: "picture", path: "image", label: "Picture on the badge", maxSide: 600, choosesDrawing: true },
        ...[0, 1, 2].flatMap(catPhoto)
      ]
    }
  };

  // src/admin/scripts/content/upload.js
  var ACCEPTED = ["image/png", "image/jpeg", "image/webp"];
  var QUALITY = 0.84;
  var running = 0;
  var ACCEPTED_TYPES = ACCEPTED.join();
  var isUploading = () => running > 0;
  async function openPicture(file) {
    const error3 = new Error("This file does not open as a picture. Use JPG, PNG or WebP.");
    if (!ACCEPTED.includes(file.type)) throw error3;
    try {
      return await createImageBitmap(file);
    } catch {
      throw error3;
    }
  }
  async function shrink(file, longestSide) {
    const picture = await openPicture(file);
    const scale = Math.min(1, longestSide / Math.max(picture.width, picture.height));
    const canvas = create("canvas", {
      width: Math.max(1, Math.round(picture.width * scale)),
      height: Math.max(1, Math.round(picture.height * scale))
    });
    canvas.getContext("2d").drawImage(picture, 0, 0, canvas.width, canvas.height);
    return new Promise((resolve) => canvas.toBlob(resolve, "image/webp", QUALITY));
  }
  var asText = (blob) => new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.readAsDataURL(blob);
  });
  async function uploadPicture(file, longestSide) {
    running += 1;
    try {
      const picture = await shrink(file, longestSide);
      if (!hasServer) return await asText(picture);
      const saved = await withSignIn(() => callApi("POST", "images", picture));
      return saved.image;
    } finally {
      running -= 1;
    }
  }

  // src/admin/scripts/form/price.js
  var PRICE = /^\d+(\.\d{1,2})?$/;
  var MAX_PRICE = 9999;
  function parsePrice(typed) {
    const text2 = typed.trim().replace(/^\$\s*/, "").replace(",", ".");
    return PRICE.test(text2) ? Number(text2) : NaN;
  }
  function formatPrice(value, canBeZero) {
    if (!Number.isFinite(value) || !value && !canBeZero) return "";
    return Number.isInteger(value) ? String(value) : value.toFixed(2);
  }
  var isPrice = (value, { canBeZero = false } = {}) => value >= (canBeZero ? 0 : 0.01) && value <= MAX_PRICE;
  var priceInput = (value, onChange, { canBeZero = false } = {}) => create("input", {
    className: "input",
    inputMode: "decimal",
    autocomplete: "off",
    value: formatPrice(value, canBeZero),
    on: { input: (event) => onChange(parsePrice(event.target.value)) }
  });

  // src/admin/scripts/form/checks.js
  var flat = (fields) => fields.flatMap((field) => field.type === "pair" ? field.fields : [field]);
  var cellsOf = (row) => [row].flat();
  var isFilledCell = (cell) => typeof cell === "number" ? cell > 0 || Number.isNaN(cell) : Boolean(cell.trim());
  var isRightCell = (cell, column) => column.isPrice ? isPrice(cell) : column.optional || Boolean(cell.trim());
  function dropEmptyRows(fields, draft) {
    let dropped = false;
    for (const field of fields.filter(({ type }) => type === "rows")) {
      const rows = getAt(draft, field.path);
      const filled = rows.filter((row) => cellsOf(row).some(isFilledCell));
      if (filled.length < rows.length && filled.length >= field.min) {
        setAt(draft, field.path, filled);
        dropped = true;
      }
    }
    return dropped;
  }
  var CHECKS = {
    text(field, value) {
      if (field.optional || value.trim()) return [];
      return [{ path: field.path, message: `Fill in “${field.label}”.`, short: field.label }];
    },
    number(field, value, draft) {
      if (field.isHidden?.(draft) || isPrice(value, field)) return [];
      const message2 = value === 0 ? `“${field.label}” must be more than 0, such as 4.50.` : `“${field.label}” needs a number, such as 4.50.`;
      return [{ path: field.path, message: message2, short: field.label }];
    },
    rows(field, rows, draft) {
      const problems = [];
      if (field.titlePath && rows.length && !getAt(draft, field.titlePath).trim()) {
        problems.push({
          path: field.titlePath,
          message: `Write what they choose in “${field.label}”, such as Size.`,
          short: `${field.label} (what it is called)`
        });
      }
      const rowIsRight = (row) => field.columns.every((column, i) => isRightCell(cellsOf(row)[i], column));
      const names = rows.map((row) => String(cellsOf(row)[0]).trim());
      if (!rows.every(rowIsRight)) {
        const message2 = `“${field.label}” has an empty or wrong box.`;
        problems.push({ path: field.path, message: message2, short: field.label });
      } else if (field.titlePath && new Set(names).size !== names.length) {
        const message2 = `Two lines in “${field.label}” have the same name.`;
        problems.push({ path: field.path, message: message2, short: field.label });
      }
      return problems;
    }
  };
  CHECKS.textarea = CHECKS.text;
  function findProblems(fields, draft) {
    const problems = flat(fields).flatMap(
      (field) => CHECKS[field.type]?.(field, getAt(draft, field.path), draft) || []
    );
    if (draft.extra?.items.length && !draft.choice.items.length) {
      problems.push({
        path: "choice.items",
        message: "Fill in the first choice before the second.",
        short: "Sizes or colours"
      });
    }
    return problems;
  }
  var problemText = (problems) => problems.length === 1 ? problems[0].message : `Please check: ${problems.map((problem2) => problem2.short).join(", ")}.`;
  function wrongInput(fieldset, field) {
    const inputs = [...fieldset.querySelectorAll(".row .input")];
    const isWrong = (input) => {
      const column = field.columns[input.dataset.column];
      return !isRightCell(column.isPrice ? parsePrice(input.value) : input.value, column);
    };
    return inputs.find(isWrong) || inputs[0] || fieldset.querySelector("button");
  }
  function markProblems(host2, fields, problems) {
    for (const input of host2.querySelectorAll("[aria-invalid]")) input.removeAttribute("aria-invalid");
    const inputs = problems.map(({ path }) => {
      const element2 = host2.querySelector(`[data-path="${path}"]`);
      if (!element2.matches("fieldset")) return element2;
      return wrongInput(
        element2,
        flat(fields).find((field) => field.path === path)
      );
    });
    for (const input of inputs) if (input.matches(".input")) input.setAttribute("aria-invalid", "true");
    inputs[0]?.focus();
  }
  function clearMarksWhileTyping() {
    document.addEventListener("input", ({ target }) => target.removeAttribute("aria-invalid"));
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

  // src/admin/scripts/content/thumbnail.js
  var image = (src) => create("img", { src, alt: "" });
  var thumbnail = (item, kind) => create("span", { className: "thumb" }, item.image ? image(item.image) : drawing(kind, item.art) || "");

  // src/admin/scripts/form/picture-field.js
  var CHOOSE = "Choose a picture";
  function drawingSelect(form2) {
    const options = selectAll(`template[data-kind=${form2.kind}]`).map(
      ({ id, dataset }) => create("option", {
        value: id.replace(`drawing-${form2.kind}-`, ""),
        textContent: `Drawing: ${dataset.name}`
      })
    );
    const select = create(
      "select",
      {
        className: "input",
        ariaLabel: "Drawing",
        on: {
          change: () => {
            form2.draft.art = select.value;
            form2.onChange();
            form2.refresh();
          }
        }
      },
      ...options
    );
    select.value = form2.draft.art;
    return select;
  }
  function pictureField(field, form2, { id, help }) {
    const thumb = create("span", { className: field.wide ? "thumb wide" : "thumb" });
    const error3 = create("p", { className: "error", role: "alert" });
    const select = field.choosesDrawing ? drawingSelect(form2) : "";
    const chooseLabel = create("label", { className: "button", htmlFor: id, textContent: CHOOSE });
    const fileInput = create("input", {
      id,
      type: "file",
      className: "file",
      accept: ACCEPTED_TYPES,
      ariaLabel: `${field.label}: choose a picture`,
      on: { change: addPicture }
    });
    const removeButton = create("button", {
      type: "button",
      className: "text-button",
      textContent: field.firstPhoto ? "Use the first photo" : "Use the drawing",
      on: {
        click: () => {
          write("");
          fileInput.focus();
        }
      }
    });
    function shownPicture(url) {
      if (url) return image(url);
      if (field.isLeftOut?.(form2.draft)) return "";
      if (field.firstPhoto) return image(field.firstPhoto);
      const [kind, name] = field.drawingOf?.(form2.draft) || [form2.kind, form2.draft.art];
      return drawing(kind, name) || "";
    }
    function render() {
      const url = getAt(form2.draft, field.path);
      thumb.replaceChildren(shownPicture(url));
      removeButton.hidden = !url;
      if (select) select.hidden = Boolean(url);
    }
    function write(url) {
      setAt(form2.draft, field.path, url);
      form2.onChange();
      render();
    }
    async function addPicture() {
      const [file] = fileInput.files;
      fileInput.value = "";
      if (!file) return;
      error3.textContent = "";
      chooseLabel.textContent = "Adding…";
      try {
        write(await uploadPicture(file, field.maxSide));
      } catch (failure) {
        error3.textContent = failure.message;
        error3.scrollIntoView({ block: "center" });
      }
      chooseLabel.textContent = CHOOSE;
    }
    form2.refreshers.push(render);
    const buttons = create("div", { className: "picture-buttons" }, fileInput, chooseLabel, removeButton);
    return [
      create("p", { className: "field-label", textContent: field.label }),
      create("div", { className: "picture-field" }, thumb, create("div", {}, buttons, select, help, error3))
    ];
  }

  // src/admin/scripts/form/rows-field.js
  function rowsField(field, form2, { id, help }) {
    const rows = getAt(form2.draft, field.path);
    const single = field.columns.length === 1;
    const list = create("div");
    const addButton = create("button", {
      type: "button",
      className: "text-button",
      textContent: field.addLabel,
      on: { click: addRow }
    });
    const title = field.titlePath ? titleInput() : "";
    function titleInput() {
      const input = create("input", {
        id: `${id}-title`,
        className: "input",
        maxLength: 30,
        value: getAt(form2.draft, field.titlePath),
        data: { path: field.titlePath },
        on: {
          input: () => {
            setAt(form2.draft, field.titlePath, input.value);
            form2.onChange();
          }
        }
      });
      const label = create("label", { className: "help", htmlFor: input.id, textContent: field.titleLabel });
      return create("div", { className: "choice-title" }, label, input);
    }
    function cell(row, rowIndex, column, columnIndex) {
      const value = single ? row : row[columnIndex];
      const write = (next) => {
        if (single) rows[rowIndex] = next;
        else row[columnIndex] = next;
        form2.onChange();
      };
      const input = column.isPrice ? priceInput(value, write) : create("input", {
        className: "input",
        maxLength: column.max,
        value,
        on: { input: () => write(input.value) }
      });
      input.placeholder = column.name;
      input.ariaLabel = `${field.label}, ${rowIndex + 1}: ${column.name}`;
      input.dataset.column = columnIndex;
      input.classList.toggle("narrow", Boolean(column.narrow));
      return input;
    }
    function removeRow(index) {
      rows.splice(index, 1);
      form2.onChange();
      render();
      const neighbour = list.children[Math.min(index, rows.length - 1)];
      (neighbour?.querySelector("input") || addButton).focus();
    }
    const blankCell = (column, index) => column.isPrice ? (rows.length ? rows.at(-1)[index] : form2.draft.price) || 0 : "";
    function addRow() {
      rows.push(single ? "" : field.columns.map(blankCell));
      form2.onChange();
      render();
      const titleBox = title && title.querySelector("input");
      if (titleBox && !titleBox.value) titleBox.focus();
      else list.lastChild.querySelector("input").focus();
    }
    function render() {
      const removeButton = (index) => create("button", {
        type: "button",
        className: "remove-button",
        textContent: "×",
        ariaLabel: `Remove ${field.label}, ${index + 1}`,
        disabled: rows.length <= field.min,
        on: { click: () => removeRow(index) }
      });
      list.replaceChildren(
        ...rows.map(
          (row, index) => create(
            "div",
            { className: "row" },
            ...field.columns.map((column, i) => cell(row, index, column, i)),
            removeButton(index)
          )
        )
      );
      if (title) title.hidden = !rows.length;
      addButton.hidden = rows.length >= field.max;
      form2.refresh();
    }
    render();
    const legend = create("legend", { textContent: field.label });
    return [create("fieldset", { data: { path: field.path } }, legend, help, title, list, addButton)];
  }

  // src/admin/scripts/form/form.js
  var fieldNumber = 0;
  var FIELDS = {
    heading: (field) => [create("h2", { textContent: field.label })],
    pair: (field, form2) => [
      create(
        "div",
        { className: "pair" },
        ...field.fields.map((inner) => create("div", {}, ...buildField(inner, form2)))
      )
    ],
    check(field, form2, { id, help, describe }) {
      const write = writer(field, form2);
      const input = create("input", {
        id,
        type: "checkbox",
        checked: getAt(form2.draft, field.path),
        on: { change: () => write(input.checked) }
      });
      return [create("label", { className: "check" }, describe(input), field.label), help];
    },
    text(field, form2, tools) {
      const write = writer(field, form2);
      const input = create("input", {
        id: tools.id,
        className: "input",
        maxLength: field.max,
        value: getAt(form2.draft, field.path),
        on: {
          input: () => {
            write(input.value);
            if (field.optional) form2.refresh();
          }
        }
      });
      return [labelled(field, input, tools)];
    },
    textarea(field, form2, tools) {
      const write = writer(field, form2);
      const input = create("textarea", {
        id: tools.id,
        className: "input",
        maxLength: field.max,
        value: getAt(form2.draft, field.path),
        on: { input: () => write(input.value) }
      });
      return [labelled(field, input, tools)];
    },
    select(field, form2, tools) {
      const write = writer(field, form2);
      const options = Object.entries(field.options).map(
        ([value2, textContent]) => create("option", { value: value2, textContent })
      );
      const input = create(
        "select",
        {
          id: tools.id,
          className: "input",
          on: { change: () => write(field.isNumber ? Number(input.value) : input.value) }
        },
        ...options
      );
      const value = getAt(form2.draft, field.path);
      input.value = field.isNumber ? Number(value) : value;
      return [labelled(field, input, tools)];
    },
    number(field, form2, tools) {
      const input = priceInput(getAt(form2.draft, field.path), writer(field, form2), field);
      input.id = tools.id;
      const box2 = labelled(field, input, tools);
      if (field.isHidden) form2.refreshers.push(() => box2.hidden = field.isHidden(form2.draft));
      return [box2];
    },
    picture: pictureField,
    rows: rowsField
  };
  function writer(field, form2) {
    return (value) => {
      setAt(form2.draft, field.path, value);
      form2.onChange();
    };
  }
  var labelled = (field, input, { id, help, describe }) => create("div", {}, create("label", { htmlFor: id, textContent: field.label }), describe(input), help);
  function buildField(field, form2) {
    fieldNumber += 1;
    const id = `field-${fieldNumber}`;
    const help = field.help ? create("p", { className: "help", id: `${id}-help`, textContent: field.help }) : "";
    const describe = (input) => {
      if (field.help) input.setAttribute("aria-describedby", `${id}-help`);
      input.dataset.path = field.path;
      return input;
    };
    return FIELDS[field.type](field, form2, { id, help, describe });
  }
  function buildForm(host2, fields, draft, { kind, onChange }) {
    const form2 = {
      draft,
      kind,
      onChange,
      refreshers: [],
      refresh: () => form2.refreshers.forEach((refresher) => refresher())
    };
    const enterButton = create("button", { hidden: true });
    host2.replaceChildren(enterButton, ...fields.flatMap((field) => buildField(field, form2)));
    form2.refresh();
  }

  // src/admin/scripts/editors/item-changes.js
  var LOVED_PLACES = [1, 2, 3];
  var randomEnd = () => Math.random().toString(36).slice(2, 6).padEnd(4, "0");
  function newId(name, items) {
    const letters = name.toLowerCase().normalize("NFD").replace(/[^a-z0-9]+/g, "-").replace(/^[^a-z]+|-+$/g, "").slice(0, 30);
    const base = letters || "item";
    let id;
    do
      id = `${base}-${randomEnd()}`;
    while (items.some((item) => item.id === id));
    return id;
  }
  function withRealPrice(item) {
    if (item.price === void 0 || item.price >= 0.01 && item.price <= MAX_PRICE) return item;
    return { ...item, price: item.choice?.items[0]?.[1] ?? 0.01 };
  }
  var isMostLoved = (dish) => Boolean(dish?.loved && dish.section in EVERYDAY_SECTIONS);
  function givePlace(menu, dish, oldPlace) {
    if (!isMostLoved(dish)) return;
    const others = menu.filter((other) => other !== dish && isMostLoved(other));
    const moved = others.find((other) => other.loved === dish.loved);
    if (!moved) return;
    const isFree = (place) => place !== dish.loved && !others.some((other) => other.loved === place);
    moved.loved = [oldPlace, ...LOVED_PLACES].find((place) => place && isFree(place)) || 0;
  }
  function withDraft(content2, { tab: tab2, id, draft }) {
    const next = copy(content2);
    const item = withRealPrice(copy(draft));
    if (id) {
      const index = next[tab2].findIndex((other) => other.id === id);
      const before = next[tab2][index];
      next[tab2][index] = item;
      if (tab2 === "menu") givePlace(next.menu, item, before.loved);
      return { next, id };
    }
    item.id = newId(item.name, next[tab2]);
    next[tab2].push(item);
    if (tab2 === "menu") givePlace(next.menu, item);
    return { next, id: item.id };
  }
  function withoutItem(content2, tab2, id) {
    const next = copy(content2);
    next[tab2] = next[tab2].filter((item) => item.id !== id);
    return next;
  }
  function withItemAt(content2, tab2, deleted, index) {
    const next = copy(content2);
    const item = copy(deleted);
    if (tab2 === "menu" && next.menu.filter(isMostLoved).length >= LOVED_PLACES.length) item.loved = 0;
    next[tab2].splice(index, 0, item);
    if (tab2 === "menu") givePlace(next.menu, item);
    return next;
  }
  function withMovedItem(content2, tab2, id, targetId) {
    const next = copy(content2);
    const from = next[tab2].findIndex((item2) => item2.id === id);
    const to = next[tab2].findIndex((item2) => item2.id === targetId);
    const [item] = next[tab2].splice(from, 1);
    next[tab2].splice(to, 0, item);
    return next;
  }
  function tooManyLoved(content2, { tab: tab2, id, draft }) {
    if (tab2 !== "menu" || !isMostLoved(draft)) return "";
    if (isMostLoved(content2.menu.find((dish) => dish.id === id))) return "";
    const loved = content2.menu.filter((dish) => dish.id !== id && isMostLoved(dish));
    if (loved.length < LOVED_PLACES.length) return "";
    const names = loved.map((dish) => dish.name).join(", ");
    return `Only three can be Most loved. Now: ${names}. Choose “No” for one of them first.`;
  }
  var SUSPICIOUS = 5;
  var pricesOf = (item) => item.choice?.items.length ? item.choice.items : item.price ? [["", item.price]] : [];
  function priceQuestion(before, draft) {
    const old = new Map(before ? pricesOf(before) : []);
    for (const [name, price] of pricesOf(draft)) {
      const was = old.get(name);
      if (was && (price >= was * SUSPICIOUS || price <= was / SUSPICIOUS)) {
        const what = [draft.name, name].filter(Boolean).join(", ");
        return `${what} was ${exactMoney(was)}. Change it to ${exactMoney(price)}?`;
      }
    }
    return "";
  }

  // src/admin/scripts/editors/open-draft.js
  var open = null;
  var openDraft = () => open;
  var closeDraft = () => open = null;
  function startDraft(tab2, draft, { id = null } = {}) {
    open = { tab: tab2, id, draft, changed: false, warned: false };
    return open;
  }
  function needsWarning() {
    if (!open?.changed || open.warned) return false;
    open.warned = true;
    return true;
  }
  function warnBeforeClosingTab() {
    window.addEventListener("beforeunload", (event) => {
      if (open?.changed) event.preventDefault();
    });
  }

  // src/admin/scripts/content/page-fields.js
  var heading = (label) => ({ type: "heading", label });
  var text = (path, label, max) => ({ type: "text", path, label, max });
  var pair = (...fields) => ({ type: "pair", fields });
  var PHOTO_DESCRIPTION = "Describe the photo for people who cannot see it";
  var SEASONS2 = {
    auto: "By date (December is Christmas)",
    christmas: "Christmas",
    ...SEASON_SECTIONS,
    winter: "Winter"
  };
  var PAGE_FIELDS = [
    heading("Season"),
    { type: "select", path: "season", label: "Drinks on show", options: SEASONS2 },
    heading("Home page"),
    text("heroTitle", "Big title", 50),
    text("heroText", "Text below", 160),
    {
      type: "picture",
      path: "heroImage",
      label: "Big photo",
      maxSide: 1800,
      firstPhoto: "assets/images/cafe.webp",
      wide: true,
      help: "A new photo stands still. The sleeping cats only breathe in the first one."
    },
    text("heroAlt", PHOTO_DESCRIPTION, 300),
    heading("Visit us"),
    text("visitTitle", "Title", 80),
    text("visitText", "Text", 200),
    pair(text("address", "Address", 120), text("town", "Town you deliver in", 60)),
    {
      type: "rows",
      path: "hours",
      label: "Opening hours",
      columns: [
        { name: "Days", max: 80 },
        { name: "Times", max: 300 }
      ],
      min: 1,
      max: 7,
      addLabel: "Add days"
    },
    { type: "textarea", path: "catRules", label: "Visiting the cats", max: 400 },
    {
      type: "picture",
      path: "roomImage",
      label: "Photo of the room",
      maxSide: 1200,
      firstPhoto: "assets/images/room.webp",
      help: "Also in the window on the About us page."
    },
    text("roomAlt", PHOTO_DESCRIPTION, 300),
    heading("Menu page"),
    text("menuTitle", "Title", 80),
    text("menuText", "Text", 160),
    heading("Store"),
    text("goodsTitle", "Title", 80),
    text("goodsText", "Text on the home page", 200),
    pair(
      { type: "number", path: "fee", label: "Delivery price in dollars", canBeZero: true },
      {
        type: "number",
        path: "freeFrom",
        label: "Free delivery from, in dollars",
        canBeZero: true,
        help: "0 means never free."
      }
    ),
    heading("About us"),
    text("aboutTitle", "Title", 80),
    { type: "textarea", path: "aboutText", label: "Text", max: 300 },
    {
      type: "rows",
      path: "story",
      label: "The story",
      columns: [
        { name: "Year", narrow: true, max: 80 },
        { name: "What happened", max: 300 }
      ],
      min: 1,
      max: 8,
      addLabel: "Add a year"
    },
    text("crewText", "Text above the cats", 200)
  ];

  // src/admin/scripts/notice.js
  var SHORT = 4e3;
  var box = byId("notice");
  var [message, undoButton, closeButton] = box.children;
  var timer;
  function hideNotice() {
    clearTimeout(timer);
    box.hidden = true;
  }
  closeButton.addEventListener("click", hideNotice);
  function showNotice(text2, { undo, afterUndo } = {}) {
    clearTimeout(timer);
    message.textContent = text2;
    undoButton.hidden = !undo;
    closeButton.hidden = !undo;
    undoButton.onclick = () => whileSaving(async () => {
      clearTimeout(timer);
      let result;
      try {
        result = await undo();
      } catch (error3) {
        showNotice(`${error3.reason || error3.message} Try Undo again.`, { undo, afterUndo });
        afterUndo();
        return;
      }
      showNotice(result || "It is back");
      afterUndo();
    });
    box.hidden = false;
    if (!undo) timer = setTimeout(hideNotice, SHORT);
  }
  var focusUndo = () => undoButton.focus();

  // src/admin/scripts/editors/preview.js
  var SHOP_PAGE = "index.html";
  var dialog2 = byId("preview");
  var phoneButton = byId("preview-phone");
  var isPhoneSize = () => phoneButton.ariaPressed === "true";
  function showPreview(content2, page) {
    const frame = create("iframe", {
      title: "The shop",
      name: PREVIEW_PREFIX + JSON.stringify(content2),
      src: `${SHOP_PAGE}#${page}`,
      className: isPhoneSize() ? "phone" : ""
    });
    byId("preview-frame").replaceChildren(frame);
    dialog2.showModal();
  }
  function startPreview() {
    byId("preview-close").addEventListener("click", () => dialog2.close());
    dialog2.addEventListener("close", () => byId("preview-frame").replaceChildren());
    phoneButton.addEventListener("click", () => {
      phoneButton.ariaPressed = String(!isPhoneSize());
      byId("preview-frame").firstChild?.classList.toggle("phone", isPhoneSize());
    });
  }

  // src/admin/scripts/editors/pages-editor.js
  var host = byId("pages-form");
  var showPagesError = (text2) => host.querySelector(".form-footer .error").textContent = text2;
  function withOldWords(content2, before, saved) {
    const next = copy(content2);
    for (const key of Object.keys(before)) {
      if (JSON.stringify(before[key]) !== JSON.stringify(saved[key])) next.shop[key] = before[key];
    }
    return next;
  }
  function openPagesEditor() {
    const open2 = startDraft("pages", copy(getContent().shop));
    const fields = create("div");
    const drawForm2 = () => buildForm(fields, PAGE_FIELDS, open2.draft, {
      onChange() {
        if (!open2.changed) hideNotice();
        open2.changed = true;
        open2.warned = false;
        showPagesError("");
      }
    });
    function nextContent() {
      if (isUploading()) {
        showPagesError(WAIT_FOR_PICTURE);
        return null;
      }
      if (dropEmptyRows(PAGE_FIELDS, open2.draft)) drawForm2();
      const problems = findProblems(PAGE_FIELDS, open2.draft);
      if (problems.length) {
        showPagesError(problemText(problems));
        markProblems(host, PAGE_FIELDS, problems);
        return null;
      }
      return { ...copy(getContent()), shop: copy(open2.draft) };
    }
    function save2(event) {
      event.preventDefault();
      const next = nextContent();
      if (!next) return;
      const before = getContent().shop;
      whileSaving(async () => {
        try {
          await saveContent(next);
        } catch (error3) {
          showPagesError(error3.message);
          return;
        }
        open2.changed = false;
        open2.warned = false;
        showPagesError("");
        showNotice("The pages are saved", {
          undo: () => changeLatest((latest) => withOldWords(latest, before, next.shop)),
          afterUndo() {
            if (!host.hidden) openPagesEditor();
          }
        });
      });
    }
    function preview2() {
      const next = nextContent();
      if (next) showPreview(next, "home");
    }
    host.replaceChildren(
      fields,
      create(
        "div",
        { className: "form-footer" },
        create("p", { className: "error", role: "alert" }),
        create("button", { type: "submit", className: "button primary", textContent: "Save" }),
        create("button", {
          type: "button",
          className: "button",
          textContent: "Preview",
          on: { click: preview2 }
        })
      )
    );
    host.onsubmit = save2;
    drawForm2();
  }

  // src/admin/scripts/list.js
  var TABS = {
    ...Object.fromEntries(Object.entries(KINDS).map(([id, kind]) => [id, kind.tab])),
    pages: "Pages and hours"
  };
  var tab = "menu";
  var search = "";
  var forgetSearch = () => search = "";
  var rowOf = (id) => selectAll("#list li").find((row) => row.dataset.id === id);
  function focusItem(id) {
    const row = rowOf(id);
    if (!row) return;
    row.querySelector(".button").focus({ preventScroll: true });
    row.scrollIntoView({ block: "nearest" });
  }
  function chooseTab(next) {
    if (next === tab) return;
    if (needsWarning()) {
      showPagesError(
        "Your changes are not saved. Press Save, or choose the tab again to leave without saving."
      );
      return;
    }
    tab = next;
    forgetSearch();
    closeDraft();
    renderList();
  }
  function tabButton([id, name]) {
    const button = create("button", { type: "button", textContent: name, on: { click: () => chooseTab(id) } });
    if (id === tab) button.setAttribute("aria-current", "page");
    return button;
  }
  var QUICK = 700;
  var lastMove = { id: "", time: 0 };
  async function moveItem(item, target, direction) {
    if (isSaving()) return;
    if (item.id !== lastMove.id && Date.now() - lastMove.time < QUICK) return;
    const buttonOf = () => rowOf(item.id).querySelector(`[data-direction=${direction}]`);
    const position = buttonOf().getBoundingClientRect().top;
    const next = withMovedItem(getContent(), tab, item.id, target.id);
    const moved = await whileSaving(async () => {
      try {
        await saveContent(next);
        return true;
      } catch (error3) {
        showNotice(error3.message);
        return false;
      }
    });
    if (!moved) return;
    renderList();
    const row = rowOf(item.id);
    const button = buttonOf();
    window.scrollBy({ top: button.getBoundingClientRect().top - position, behavior: "instant" });
    (button.disabled ? row.querySelector(".button") : button).focus({ preventScroll: true });
    row.classList.add("just-moved");
    lastMove = { id: item.id, time: Date.now() };
  }
  var moveButton = (item, target, direction) => create("button", {
    type: "button",
    className: "move-button",
    textContent: direction === "up" ? "↑" : "↓",
    ariaLabel: `Move ${item.name} ${direction}`,
    disabled: !target || Boolean(search.trim()),
    data: { direction },
    on: { click: () => moveItem(item, target, direction) }
  });
  function badges(item) {
    const badge = (textContent, className) => create("span", { textContent, className });
    return [
      ...item.show === false ? [badge("Hidden", "badge")] : [],
      ...item.loved ? [badge("Most loved", "badge loved")] : []
    ];
  }
  function listRow(item, index, group) {
    const kind = KINDS[tab];
    const editButton = create("button", {
      type: "button",
      className: "button",
      textContent: "Edit",
      ariaLabel: `Edit ${item.name}`,
      on: { click: () => openEditor(tab, item.id) }
    });
    return create(
      "li",
      { className: item.show === false ? "is-hidden" : "", data: { id: item.id } },
      thumbnail(item, tab),
      create(
        "div",
        {},
        create("b", {}, item.name, ...badges(item)),
        create("small", { textContent: kind.subtitle(item) })
      ),
      create("span", { className: "price", textContent: kind.price(item) }),
      create(
        "div",
        { className: "row-actions" },
        moveButton(item, group[index - 1], "up"),
        moveButton(item, group[index + 1], "down"),
        editButton
      )
    );
  }
  var itemList = (items) => create("ul", { className: "list" }, ...items.map(listRow));
  function groupedLists(items, groups) {
    return Object.entries(groups).flatMap(([section, title]) => {
      const group = items.filter((item) => item.section === section);
      return group.length ? [create("h2", { textContent: title }), itemList(group)] : [];
    });
  }
  function foundItems() {
    const words = search.trim().toLowerCase();
    const items = getContent()[tab].filter((item) => item.name.toLowerCase().includes(words));
    if (!items.length) return [create("p", { className: "no-match", textContent: "Nothing has that name." })];
    const { groups } = KINDS[tab];
    return groups ? groupedLists(items, groups) : [itemList(items)];
  }
  function renderList() {
    byId("tabs").replaceChildren(...Object.entries(TABS).map(tabButton));
    byId("list").hidden = tab === "pages";
    byId("pages-form").hidden = tab !== "pages";
    if (tab === "pages") {
      if (!openDraft()?.changed) openPagesEditor();
      return;
    }
    const kind = KINDS[tab];
    const results = create("div", {}, ...foundItems());
    const searchInput = create("input", {
      type: "search",
      className: "input",
      placeholder: "Find by name",
      ariaLabel: "Find by name",
      value: search,
      on: {
        input: () => {
          search = searchInput.value;
          results.replaceChildren(...foundItems());
        }
      }
    });
    const addButton = create("button", {
      type: "button",
      className: "button primary",
      textContent: `Add a ${kind.one}`,
      on: { click: () => openEditor(tab) }
    });
    const toolbar = create(
      "div",
      { className: "toolbar" },
      create("p", { textContent: kind.help }),
      create("div", { className: "find" }, searchInput),
      addButton
    );
    byId("list").replaceChildren(toolbar, results);
  }

  // src/admin/scripts/editors/item-editor.js
  var WAIT_FOR_PICTURE = "The picture is still being added. Try again in a moment.";
  var DOUBLE_TAP = 600;
  var dialog3 = byId("editor");
  var form = byId("editor-form");
  var cancelButton = byId("editor-cancel");
  var deleteButton = byId("editor-delete");
  var saveButton = byId("editor-save");
  var askedToDelete = false;
  var askedAboutPrice = false;
  var showError = (text2) => byId("editor-error").textContent = text2;
  function resetButtons() {
    showError("");
    cancelButton.textContent = "Cancel";
    deleteButton.textContent = "Delete";
    saveButton.textContent = "Save";
    askedToDelete = false;
    askedAboutPrice = false;
  }
  function drawForm() {
    const open2 = openDraft();
    buildForm(form, KINDS[open2.tab].fields, open2.draft, {
      kind: open2.tab,
      onChange() {
        if (openDraft() !== open2) return;
        open2.changed = true;
        open2.warned = false;
        resetButtons();
      }
    });
  }
  function openEditor(tab2, id) {
    const kind = KINDS[tab2];
    const item = getContent()[tab2].find((other) => other.id === id);
    startDraft(tab2, item ? copy(item) : kind.blank(), { id });
    byId("editor-title").textContent = item ? item.name : `Add a ${kind.one}`;
    deleteButton.hidden = !item;
    resetButtons();
    drawForm();
    dialog3.showModal();
    form.scrollTop = 0;
    byId("editor-title").focus();
  }
  function closeEditor(focusId) {
    closeDraft();
    dialog3.close();
    renderList();
    if (focusId) focusItem(focusId);
  }
  function leave() {
    if (isSaving()) return;
    if (needsWarning()) {
      showError("Your changes are not saved.");
      cancelButton.textContent = "Leave without saving";
      return;
    }
    closeEditor(openDraft().id);
  }
  function draftIsRight() {
    if (isUploading()) {
      showError(WAIT_FOR_PICTURE);
      return false;
    }
    const open2 = openDraft();
    const { fields } = KINDS[open2.tab];
    if (dropEmptyRows(fields, open2.draft)) {
      const position = form.scrollTop;
      drawForm();
      form.scrollTop = position;
    }
    const problems = findProblems(fields, open2.draft);
    if (problems.length) {
      showError(problemText(problems));
      markProblems(form, fields, problems);
      return false;
    }
    const lovedProblem = tooManyLoved(getContent(), open2);
    if (lovedProblem) showError(lovedProblem);
    return !lovedProblem;
  }
  var trySaving = (next) => whileSaving(async () => {
    try {
      await saveContent(next);
      return true;
    } catch (error3) {
      showError(error3.message);
      return false;
    }
  });
  function askWith(button, answer) {
    button.textContent = answer;
    button.disabled = true;
    setTimeout(() => {
      button.disabled = false;
      if (document.activeElement === document.body) button.focus();
    }, DOUBLE_TAP);
  }
  async function save() {
    if (saveButton.disabled || !draftIsRight()) return;
    const open2 = openDraft();
    const question = priceQuestion(
      getContent()[open2.tab].find((item) => item.id === open2.id),
      open2.draft
    );
    if (question && !askedAboutPrice) {
      showError(question);
      askedAboutPrice = true;
      askWith(saveButton, "Yes, save it");
      return;
    }
    const { next, id } = withDraft(getContent(), open2);
    if (!await trySaving(next)) return;
    if (!open2.id) forgetSearch();
    closeEditor(id);
    showNotice(`${open2.draft.name} is saved`);
  }
  function preview() {
    if (!draftIsRight()) return;
    const open2 = openDraft();
    const { next, id } = withDraft(getContent(), open2);
    const item = next[open2.tab].find((other) => other.id === id);
    if (item.show === false) item.show = true;
    const isOtherSeason = item.section in SEASON_SECTIONS && item.section !== seasonNow(next.shop.season).season;
    if (isOtherSeason) next.shop.season = item.section;
    showPreview({ ...next, at: id }, KINDS[open2.tab].page);
  }
  function askToDelete(item) {
    const canHide = item.show !== void 0;
    const advice = " To take it off the shop for a while, untick “Show in the shop” instead.";
    showError(`Delete ${item.name}?${canHide ? advice : ""}`);
    askedToDelete = true;
    askWith(deleteButton, "Yes, delete it");
  }
  async function deleteItem() {
    if (isUploading()) {
      showError(WAIT_FOR_PICTURE);
      return;
    }
    const { tab: tab2, id } = openDraft();
    const items = getContent()[tab2];
    const item = items.find((other) => other.id === id);
    if (items.length === 1) {
      showError("Keep at least one. You can edit this one instead.");
      return;
    }
    if (!askedToDelete) {
      askToDelete(item);
      return;
    }
    const index = items.indexOf(item);
    if (!await trySaving(withoutItem(getContent(), tab2, id))) return;
    closeEditor();
    showNotice(`${item.name} is deleted`, {
      async undo() {
        await changeLatest((latest) => withItemAt(latest, tab2, item, index));
        const back = getContent()[tab2].find((other) => other.id === id);
        return item.loved && !back.loved ? "It is back, but “Most loved” is full now" : "";
      },
      afterUndo: renderList
    });
    focusUndo();
  }
  function startEditor() {
    saveButton.addEventListener("click", save);
    byId("editor-preview").addEventListener("click", preview);
    cancelButton.addEventListener("click", leave);
    deleteButton.addEventListener("click", deleteItem);
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      save();
    });
    dialog3.addEventListener("cancel", (event) => {
      event.preventDefault();
      leave();
    });
    dialog3.addEventListener("close", () => {
      if (openDraft() && openDraft().tab !== "pages" && !dialog3.open) dialog3.showModal();
    });
  }

  // src/admin/scripts/session/login-page.js
  var email = byId("login-email");
  var password = byId("login-password");
  var error2 = byId("login-error");
  function problem() {
    if (!email.value.trim()) return { text: "Type your email.", field: email };
    if (!password.value) return { text: "Type your password.", field: password };
    return null;
  }
  async function submit(event, onSignedIn) {
    event.preventDefault();
    const missing = problem();
    error2.textContent = missing?.text || "";
    if (missing) {
      missing.field.focus();
      return;
    }
    try {
      await signIn(email.value, password.value);
    } catch (failure) {
      error2.textContent = failure.reason || failure.message;
      password.select();
      return;
    }
    if (hasServer)
      window.location.reload();
    else onSignedIn();
  }
  function showLoginPage(onSignedIn) {
    byId("app").hidden = true;
    byId("login").hidden = false;
    byId("test-account").hidden = !allowsTestAccounts;
    password.value = "";
    byId("login-form").onsubmit = (event) => submit(event, onSignedIn);
    byId("use-test-account").onclick = () => {
      email.value = test_accounts_default.admin.email;
      password.value = test_accounts_default.admin.password;
      error2.textContent = "";
      byId("login-form").querySelector(".primary").focus();
    };
    email.focus();
  }
  function hideLoginPage() {
    byId("login").hidden = true;
    byId("app").hidden = false;
  }

  // src/admin/scripts/main.js
  function openAdmin() {
    hideLoginPage();
    byId("demo-bar").hidden = hasServer;
    renderList();
  }
  async function leaveAdmin() {
    if (needsWarning()) {
      showPagesError("Your changes are not saved. Choose “Sign out” once more to drop them.");
      return;
    }
    try {
      await signOut();
    } catch (error3) {
      showNotice(error3.reason);
      return;
    }
    closeDraft();
    hideNotice();
    showLoginPage(openAdmin);
  }
  function startDemoAgain() {
    if (needsWarning()) {
      showPagesError("Your changes are not saved. Choose “Start again” once more to drop them.");
      return;
    }
    const before = getContent();
    const show = () => {
      closeDraft();
      renderList();
    };
    resetDemo();
    show();
    showNotice("The first content is back", { undo: () => saveContent(before), afterUndo: show });
  }
  async function start() {
    startEditor();
    startPreview();
    clearMarksWhileTyping();
    warnBeforeClosingTab();
    byId("view-shop").addEventListener("click", () => showPreview(getContent(), "home"));
    byId("sign-out").addEventListener("click", leaveAdmin);
    byId("demo-reset").addEventListener("click", startDemoAgain);
    if (await isSignedIn()) openAdmin();
    else showLoginPage(openAdmin);
  }
  start();
})();
