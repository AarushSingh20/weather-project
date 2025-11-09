const goToWeather = () => {
  const input = document.getElementById("city-input");
  const city = (input.value || "").trim();
  if (city.length) {
    const encoded = encodeURIComponent(city);
    const units = "metric";
    window.location.href = `weather.html?city=${encoded}&units=${units}`;
  }
};

document.getElementById("search-btn").addEventListener("click", goToWeather);

// Typeahead suggestions using Nominatim
const inputEl = document.getElementById("city-input");
const listEl = document.getElementById("city-suggestions");
let activeIndex = -1;
let lastResults = [];

const debounce = (fn, delay) => {
  let t;
  return (...args) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...args), delay);
  };
};

const fetchSuggestions = async (q) => {
  //this api for suggestion in the search bar in front page
  const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(
    q
  )}&format=json&limit=7&addressdetails=1`;
  const res = await fetch(url, { headers: { Accept: "application/json" } });
  // console.log(res);
  return res.json();
};

const labelFrom = (item) => {
  if (!item) return "";
  const primary = item.display_name?.split(",")[0] || "";
  const country = item.address?.country || "";
  return [primary, country].filter(Boolean).join(", ");
};

const showSuggestions = (items) => {
  lastResults = items;
  listEl.innerHTML = "";
  activeIndex = -1;
  if (!items || !items.length) {
    listEl.classList.remove("show");
    inputEl.setAttribute("aria-expanded", "false");
    return;
  }
  items.forEach((it, idx) => {
    const li = document.createElement("li");
    li.textContent = labelFrom(it);
    li.setAttribute("role", "option");
    li.addEventListener("mousedown", (e) => {
      // mousedown to avoid blur hiding list first
      e.preventDefault();
      inputEl.value = labelFrom(it);
      listEl.classList.remove("show");
      inputEl.setAttribute("aria-expanded", "false");
      goToWeather();
    });
    listEl.appendChild(li);
  });
  listEl.classList.add("show");
  inputEl.setAttribute("aria-expanded", "true");
};

const onInput = debounce(async () => {
  const q = (inputEl.value || "").trim();
  if (!q) {
    showSuggestions([]);
    return;
  }
  try {
    const results = await fetchSuggestions(q);
    showSuggestions(results);
  } catch (err) {
    console.error("Suggestion fetch error:", err);
    showSuggestions([]);
  }
}, 250);

inputEl.addEventListener("input", onInput);

inputEl.addEventListener("keydown", (e) => {
  const items = Array.from(listEl.querySelectorAll("li"));
  if (e.key === "Enter") {
    if (
      listEl.classList.contains("show") &&
      activeIndex >= 0 &&
      items[activeIndex]
    ) {
      items[activeIndex].dispatchEvent(new MouseEvent("mousedown"));
    } else {
      goToWeather();
    }
  } else if (e.key === "ArrowDown") {
    if (!items.length) return;
    e.preventDefault();
    activeIndex = Math.min(items.length - 1, activeIndex + 1);
    items.forEach((li) => li.classList.remove("active"));
    items[activeIndex].classList.add("active");
  } else if (e.key === "ArrowUp") {
    if (!items.length) return;
    e.preventDefault();
    activeIndex = Math.max(0, activeIndex - 1);
    items.forEach((li) => li.classList.remove("active"));
    items[activeIndex].classList.add("active");
  } else if (e.key === "Escape") {
    listEl.classList.remove("show");
    inputEl.setAttribute("aria-expanded", "false");
  }
});

inputEl.addEventListener("blur", () => {
  // slight delay to allow click selection
  setTimeout(() => {
    listEl.classList.remove("show");
    inputEl.setAttribute("aria-expanded", "false");
  }, 150);
});

// Allow setting front page background via ?bg=<image_url>
(() => {
  try {
    const params = new URL(document.location).searchParams;
    const bg = params.get("bg");
    if (bg) {
      document.documentElement.style.setProperty(
        "--hero-bg-image",
        `url('${bg}')`
      );
    }
  } catch (e) {
    console.warn("BG param handling error:", e);
  }
})();
