window.addEventListener("load", () => {
  const params = new URL(document.location).searchParams;
  const city = params.get("city");
  const useMock = params.get("mock") === "true";
  const units = (params.get("units") || "metric").toLowerCase();
  const apiKey = "YOUR_API_KEY"; // Replace with your OpenWeatherMap API key

  const tempUnit = units === "imperial" ? "°F" : "°C";
  const windUnit = units === "imperial" ? "mph" : "m/s";

  // Reverse geocoding via Nominatim to label clicked coordinates
  const reverseGeocodeFree = async (lat, lon) => {
    const url = `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lon}&format=json&addressdetails=1`;
    const res = await fetch(url, { headers: { Accept: "application/json" } });
    console.log(res);
    return res.json();
  };

  // Globally attach a map click handler by wrapping Leaflet's map factory
  (function attachGlobalMapClick() {
    if (
      !window.__leafletClickWrapped &&
      window.L &&
      typeof L.map === "function"
    ) {
      const originalLMap = L.map;
      L.map = function (...args) {
        const map = originalLMap.apply(this, args);
        if (!map.__clickBound) {
          map.__clickBound = true;
          map.on("click", async (e) => {
            const { lat: cLat, lng: cLon } = e.latlng;
            const popup = L.popup()
              .setLatLng([cLat, cLon])
              .setContent("Loading weather...")
              .openOn(map);
            try {
              let label = `Lat ${cLat.toFixed(4)}, Lon ${cLon.toFixed(4)}`;
              try {
                const rev = await reverseGeocodeFree(cLat, cLon);
                if (rev && rev.address) {
                  const parts = [
                    rev.address.city ||
                      rev.address.town ||
                      rev.address.village ||
                      rev.address.hamlet,
                    rev.address.state,
                    rev.address.country,
                  ].filter(Boolean);
                  if (parts.length) label = parts.join(", ");
                } else if (rev && rev.display_name) {
                  label = rev.display_name.split(",").slice(0, 2).join(", ");
                }
              } catch (_) {}

              let temp, humidity, wind;
              if (apiKey === "YOUR_API_KEY") {
                const om = await fetchRealtimeOpenMeteo(cLat, cLon);
                const cur = om && om.current ? om.current : null;
                if (!cur) throw new Error("No real-time data");
                temp = cur.temperature_2m;
                humidity = cur.relative_humidity_2m;
                wind = cur.wind_speed_10m;
              } else {
                const ow = await fetchWeatherByCoord(cLat, cLon);
                if (!ow || ow.cod !== 200)
                  throw new Error(ow?.message || "Failed to load");
                temp = ow.main.temp;
                humidity = ow.main.humidity;
                wind = ow.wind.speed;
              }

              const html = `<strong>${label}</strong><br/>Temp: ${Math.round(
                temp
              )}${tempUnit}<br/>Humidity: ${humidity}%<br/>Wind: ${wind} ${windUnit}`;
              popup.setContent(html);
            } catch (err) {
              popup.setContent("Unable to load weather here.");
              console.error("Map click weather error:", err);
            }
          });
        }
        return map;
      };
      window.__leafletClickWrapped = true;
    }
  })();

  const getWeatherIcon = (description) => {
    const icons = {
      "clear sky": "☀️",
      "few clouds": "🌤️",
      "scattered clouds": "⛅",
      "broken clouds": "☁️",
      "overcast clouds": "☁️",
      "shower rain": "🌦️",
      rain: "🌧️",
      "light rain": "🌦️",
      "moderate rain": "🌧️",
      "heavy intensity rain": "⛈️",
      thunderstorm: "⛈️",
      snow: "🌨️",
      mist: "🌫️",
      fog: "🌫️",
      haze: "🌫️",
    };

    const desc = description?.toLowerCase() || "";
    for (const [key, icon] of Object.entries(icons)) {
      if (desc.includes(key)) return icon;
    }
    return "🌤️"; // default
  };

  const render = (data) => {
    if (!data || data.cod !== 200) {
      document.getElementById("city-name").textContent =
        data?.message || "Unable to load weather.";
      return;
    }
    const cityLabel = [data.name, data.sys?.country].filter(Boolean).join(", ");
    document.getElementById("city-name").textContent = cityLabel;
    document.getElementById("date").textContent = new Date().toDateString();
    document.getElementById("temperature").textContent = `${Math.round(
      data.main.temp
    )}${tempUnit}`;

    const description = data.weather?.[0]?.description || "";
    document.getElementById("weather-description").textContent = description;

    // Update weather icon
    const iconElement = document.querySelector(".icon-placeholder");
    if (iconElement) {
      iconElement.textContent = getWeatherIcon(description);
    }

    document.getElementById(
      "humidity"
    ).textContent = `💧 Humidity: ${data.main.humidity}%`;
    document.getElementById(
      "wind-speed"
    ).textContent = `💨 Wind: ${data.wind.speed} ${windUnit}`;
    document.getElementById("uv-index").textContent = `☀️ UV Index: Moderate`;
    document.getElementById(
      "dew-point"
    ).textContent = `🌡️ Dew Point: ${Math.round(
      data.main.temp - 5
    )}${tempUnit}`;
    document.getElementById("visibility").textContent = `👁️ Visibility: ${(
      data.visibility / 1000
    ).toFixed(1)} km`;

    const { lon, lat } = data.coord;
    const map = L.map("map").setView([lat, lon], 12);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).addTo(map);
    L.marker([lat, lon]).addTo(map).bindPopup(cityLabel).openPopup();

    // Add sample daily forecast cards for demonstration
    const dailyCards = document.getElementById("daily-cards");
    if (dailyCards) {
      const days = [
        "Monday",
        "Tuesday",
        "Wednesday",
        "Thursday",
        "Friday",
        "Saturday",
        "Sunday",
      ];
      const icons = ["☀️", "🌤️", "⛅", "🌧️", "⛈️", "🌤️", "☀️"];
      const temps = [
        "22°/15°",
        "20°/14°",
        "18°/12°",
        "16°/10°",
        "19°/13°",
        "21°/14°",
        "23°/16°",
      ];

      dailyCards.innerHTML = days
        .slice(0, 5)
        .map(
          (day, index) => `
        <div class="daily-card">
          <div style="display: flex; align-items: center; gap: 15px;">
            <span style="font-size: 2rem;">${icons[index]}</span>
            <div>
              <div style="font-weight: 600; color: #2d3748;">${day}</div>
              <div style="font-size: 0.9rem; color: #718096;">${
                index === 0 ? "Today" : ""
              }</div>
            </div>
          </div>
          <div style="font-weight: 600; font-size: 1.2rem; color: #4a5568;">${
            temps[index]
          }</div>
        </div>
      `
        )
        .join("");
    }
  };

  // const geocodeCity = async (name) => {
  //   const url = `https://api.openweathermap.org/geo/1.0/direct?q=${encodeURIComponent(
  //     name
  //   )}&limit=1&appid=${apiKey}`;
  //   const res = await fetch(url);
  //   const arr = await res.json();
  //   return Array.isArray(arr) && arr.length ? arr[0] : null;
  // };

  // Free geocoding via OpenStreetMap Nominatim (no API key required)
  const geocodeCityFree = async (name) => {
    if (!name) return null;
    const url = `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(
      name
    )}&format=json&limit=1&addressdetails=1`;

    const res = await fetch(url, { headers: { Accept: "application/json" } });

    // console.log(res);

    const arr = await res.json();
    return Array.isArray(arr) && arr.length ? arr[0] : null;
  };

  const fetchWeatherByCoord = async (lat, lon) => {
    const url = `https://api.openweathermap.org/data/2.5/weather?lat=${lat}&lon=${lon}&appid=${apiKey}&units=${units}`;
    const res = await fetch(url);
    // console.log(res);
    return res.json();
  };

  const fetchMock = async () => {
    const res = await fetch("mock/noida.json");
    return res.json();
  };

  // Real-time weather via Open-Meteo (no API key required)
  const fetchRealtimeOpenMeteo = async (lat, lon) => {
    const tempUnitParam = units === "imperial" ? "fahrenheit" : "celsius";
    const windUnitParam = units === "imperial" ? "mph" : "ms";
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,wind_speed_10m&temperature_unit=${tempUnitParam}&windspeed_unit=${windUnitParam}`;
    const res = await fetch(url, { headers: { Accept: "application/json" } });
    return res.json();
  };

  (async () => {
    try {
      // Hook unit selector to update the page query and reload
      const unitSelect = document.getElementById("unit-select");
      if (unitSelect) {
        unitSelect.value = units;
        unitSelect.addEventListener("change", () => {
          const url = new URL(document.location);
          url.searchParams.set("units", unitSelect.value);
          window.location.href = url.toString();
        });
      }

      // console.log(
      //   `[Weather] Init: city=${city}, units=${units}, mock=${useMock}, key='${apiKey.slice(
      //     0,
      //     4
      //   )}...'`
      // );

      let data;
      if (useMock) {
        // console.log("[Weather] Using mock data.");
        // data = await fetchMock();
        // // If a city was searched, try to geocode it with free Nominatim and override name/coord
        // if (city) {
        //   console.log(`[Weather] Free geocoding city (mock mode): ${city}`);
        //   const geoFree = await geocodeCityFree(city);
        //   if (geoFree) {
        //     const countryCode =
        //       geoFree.address && geoFree.address.country_code
        //         ? geoFree.address.country_code.toUpperCase()
        //         : data.sys?.country || "";
        //     const cityName = geoFree.display_name
        //       ? geoFree.display_name.split(",")[0]
        //       : city;
        //     data.name = cityName;
        //     data.sys = Object.assign({}, data.sys, { country: countryCode });
        //     data.coord = {
        //       lat: parseFloat(geoFree.lat),
        //       lon: parseFloat(geoFree.lon),
        //     };
        //   }
        // }
      } else if (city) {
        // If no API key, use free geocoding + Open-Meteo for real-time values
        const noKey = apiKey === "YOUR_API_KEY";
        if (noKey) {
          console.log(`[Weather] Free geocoding city: ${city}`);
          const geoFree = await geocodeCityFree(city);
          if (!geoFree) {
            console.error(`[Weather] City not found: ${city}`);
            render({ cod: 404, message: `City not found: ${city}` });
            return;
          }
          console.log(
            `[Weather] Fetching real-time from Open-Meteo for ${geoFree.lat}, ${geoFree.lon}`
          );
          const om = await fetchRealtimeOpenMeteo(geoFree.lat, geoFree.lon);
          const current = om && om.current ? om.current : null;
          if (!current) {
            console.error(
              "[Weather] Failed to load real-time data from Open-Meteo."
            );
            render({ cod: 500, message: "Failed to load real-time data." });
            return;
          }
          const countryCode =
            geoFree.address && geoFree.address.country_code
              ? geoFree.address.country_code.toUpperCase()
              : "";
          const cityName = geoFree.display_name
            ? geoFree.display_name.split(",")[0]
            : city;
          data = {
            cod: 200,
            name: cityName,
            sys: { country: countryCode },
            main: {
              temp: current.temperature_2m,
              humidity: current.relative_humidity_2m,
            },
            wind: { speed: current.wind_speed_10m },
            weather: [{ description: "" }],
            coord: {
              lat: parseFloat(geoFree.lat),
              lon: parseFloat(geoFree.lon),
            },
          };
        } else {
          console.log(`[Weather] Geocoding city: ${city}`);
          const geo = await geocodeCity(city);
          if (!geo) {
            console.error(`[Weather] City not found: ${city}`);
            render({ cod: 404, message: `City not found: ${city}` });
            return;
          }
          console.log(`[Weather] Fetching weather for ${geo.lat}, ${geo.lon}`);
          data = await fetchWeatherByCoord(geo.lat, geo.lon);
          // Override name with geocoded label for clarity
          if (data && data.cod === 200) {
            data.name = [geo.name || data.name, geo.country]
              .filter(Boolean)
              .join(", ");
          }
        }
      } else {
        console.error("[Weather] No city provided.");
        render({ cod: 400, message: "No city provided." });
        return;
      }

      console.log("[Weather] Rendering data:", data);
      render(data);
    } catch (err) {
      console.error("Error fetching weather data:", err);
      document.getElementById("city-name").textContent =
        "Error fetching weather data.";
    }
  })();
});
