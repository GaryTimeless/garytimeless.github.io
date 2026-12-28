"use strict";

const { vehicles, models } = vehicleCatalog;
const query = document.getElementById("query");
const brand = document.getElementById("brand");
const tableBody = document.getElementById("vehicle-rows");
const headers = [];
const dialog = document.getElementById("vehicle-dialog");
const counts = document.getElementById("result-count");
const empty = document.getElementById("empty");
const collator = new Intl.Collator("de", { numeric: true });
const number = new Intl.NumberFormat("de-DE");
const meters = new Intl.NumberFormat("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const leasingTerm = 48;
const file = (vehicle) => `assets/${vehicle.key}.webp`;
let sort = "price";
let direction = 1;

for (const name of [...new Set(Object.values(models).map((model) => model.brand))].sort(collator.compare)) {
  brand.add(new Option(name, name));
}

function make(tag, label, className) {
  const item = document.createElement(tag);
  if (label) item.textContent = label;
  if (className) item.className = className;
  return item;
}

function external(label, url, accessibleLabel) {
  const link = make("a", label, "out-link");
  link.href = url;
  link.target = "_blank";
  link.rel = "noopener noreferrer";
  if (accessibleLabel) link.setAttribute("aria-label", accessibleLabel);
  return link;
}

function valueLabel(value, unit, format = number) {
  return value == null ? "–" : `${format.format(value)} ${unit}`;
}

function effectiveLeasingRate(offer) {
  return offer ? offer.monthly + offer.delivery / leasingTerm : null;
}

const byId = id => document.getElementById(id);
let view = "spec";
const labels = {
  price:"Barpreis", leasing:"Leasing effektiv", battery:"Akku", charge:"DC max.", time:"10–80 %",
  length:"Länge", boot:"Heck", frunk:"Frunk", summer:"Sommer", winter:"Winter",
  seat:"Sitzbezug", service:"Service / Kontakt", used:"Gebraucht", monthly:"Rate / Monat",
  final:"Schlussrate", total:"Gesamtpreis", adac:"ADAC / Jahr", annualInsurance:"Prognose / Jahr", insurance:"Prognose / Monat", combined:"Rate + Vers."
};
const columns = {
  spec:["price","leasing","battery","charge","time","length","boot","frunk"],
  road:["summer","winter","seat","service","boot","length"],
  cost:["adac","annualInsurance","insurance","monthly","combined","final","total","price","used"]
};
function updateCosts() {
  const values = [...document.querySelectorAll(".fields input")];
  const [down,rate,months,balloon,premium,extras] = values.map(field => field.valueAsNumber);
  const filled = field => field.validity.valid && field.value !== "";
  const insuranceValid = values.slice(4).every(filled) && extras <= premium;
  const valid = values.slice(0,4).every(filled) && insuranceValid;
  byId("validation").textContent = valid ? "" : "Bitte alle Felder prüfen. Extras dürfen den Jahresbeitrag nicht übersteigen.";
  const interest = Math.expm1(Math.log1p(rate / 100) / 12);
  const factor = interest ? -Math.expm1(-months * Math.log1p(interest)) / interest : months;
  for (const car of vehicles) {
    car.monthly = car.final = car.total = car.insurance = car.combined = null;
    car.annualInsurance = null;
    if (insuranceValid && car.adac != null) {
      car.annualInsurance = (premium - extras) * car.adac / benchmarks[27][0] + extras;
      car.insurance = car.annualInsurance / 12;
    }
    if (!valid) continue;
    const price = byId("basis").value === "new" ? car.price : car.used;
    if (!price || price <= down || price - down < price * balloon / 100) continue;
    car.final = price * balloon / 100;
    car.monthly = (price - down - car.final) / factor + car.final * interest;
    car.total = down + car.monthly * months + car.final;
    if (car.insurance != null) car.combined = car.monthly + car.insurance;
  }
}
for (const car of vehicles) {
  const id = car.id;
  car.adac = benchmarks[id]?.[0];
  car.winter = highway[id]?.[1];
  car.summer = highway[id]?.[2];
  car.seat = upholstery[id]?.[0];
  car.service = services[models[car.key].brand]?.[0];
  car.used = usedOffers[id]?.[0];
  car.leasingValue = effectiveLeasingRate(car.leasing);
}
function stats(car, keys = Object.keys(labels)) {
  const offer = usedOffers[car.id];
  const notes = {battery:car.batteryBasis, time:car.timeNote, used:offer && offer[1],
    adac: car.id === 27 ? "Referenz" : benchmarks[car.id]?.[2] ? "Näherung" : "", monthly:car.monthly == null ? "" : byId("basis").value === "used" ? "Gebraucht" : "Liste"};
  const units = {battery:"kWh",charge:"kW",time:"min",boot:"l",frunk:"l",summer:"km",winter:"km"};
  return keys.map(key => {
    let value = car[key];
    if (key === "leasing") value = valueLabel(car.leasingValue,"€/Monat",meters);
    else if (key === "length") value = valueLabel(car.length / 1000,"m",meters);
    else if (key === "seat" || key === "service") value = value || "Offen";
    else if (units[key]) value = valueLabel(value,units[key]);
    else value = valueLabel(value == null ? null : Math.round(value),"€");
    return [labels[key],value,notes[key],key==="leasing" ? car.leasing : null];
  });
}
function setView(next) {
  view = next;
  for (const btn of document.querySelectorAll("[data-view]")) btn.setAttribute("aria-pressed",btn.dataset.view === next);
  byId("road").hidden = next !== "road";
  byId("cost").hidden = next !== "cost";
  sort = next === "road" ? "winter" : next === "cost" ? "monthly" : "price";
  direction = next === "road" ? -1 : 1;
  const row = document.querySelector("thead tr");
  row.replaceChildren();
  headers.length = 0;
  for (const key of ["name",...columns[view]]) {
    const th = make("th");
    th.scope = "col";
    const button = make("button",key === "name" ? "Modell " : labels[key]+" ");
    button.dataset.sort = key;
    const arrow = make("span");
    arrow.setAttribute("aria-hidden","true");
    button.append(arrow);
    button.addEventListener("click",()=>{
      direction = sort === key ? -direction : 1;
      sort = key;
      render();
    });
    th.append(button);
    row.append(th);
    headers.push(button);
  }
  const last = make("th","Links");
  last.scope = "col";
  row.append(last);
  document.querySelector(".table-scroll").scrollLeft = 0;
  render();
}

function openDetails(vehicle) {
  const model = models[vehicle.key];
  const photo = dialog.querySelector(".detail-photo");
  photo.src = file(vehicle);
  photo.alt = vehicle.key === "id4-2022"
    ? "Referenzfoto des VW ID.4, Modelljahr 2022"
    : `Modellfoto: ${vehicle.name}`;
  document.getElementById("detail-title").textContent = vehicle.name;
  document.getElementById("detail-description").textContent = vehicle.description;
  document.getElementById("detail-specs").replaceChildren(...stats(vehicle).map(([label, value, note, offer]) => {
    const group = make("div");
    const detail = make("dd", note ? `${value} · ${note}` : value);
    if (offer) {
      detail.append(make("small",
        ` · ${valueLabel(offer.monthly, "€/Monat", meters)} Rate + ${valueLabel(offer.delivery, "€")} Überführung · Stand ${offer.date}`));
    }
    group.append(make("dt", label), detail);
    return group;
  }));
  document.getElementById("detail-links").replaceChildren(
    external("Hersteller", model.manufacturer),
    external("Modellseite", model.model),
    external("Datenquelle", vehicle.source),
    external("Bildquelle", model.photo),
  );
  if (vehicle.leasing) {
    document.getElementById("detail-links").append(external("Leasingangebot", vehicle.leasing.source));
  }
  const credit = document.getElementById("photo-credit");
  credit.hidden = !model.photoCredit;
  credit.replaceChildren();
  if (model.photoCredit) {
    credit.append("Foto: ", external(model.photoCredit, model.photoOrigin), " · ",
      external(model.licenseName, model.licenseUrl), " · verkleinert");
  }
  const id = vehicle.id;
  const links = byId("detail-links");
  const description = byId("detail-description");
  const offer = usedOffers[id];
  const service = services[model.brand];
  const seat = upholstery[id];
  const benchmark = benchmarks[id];
  const note = text => description.append(make("span",text,"detail-note"));
  if (id === 14) note("Autobahnwerte des Core RWD mit gleicher Akkugröße als Näherung.");
  if (offer) {
    note(`Inserat vom ${offer[5] || "24.12.2026"} · ${offer[1]} · EZ ${offer[2]} · ${valueLabel(offer[3],"km")} · mobile.de`);
    if (offer[4]) links.append(external("Angebot / Händler",offer[4]));
  }
  if (seat) {
    links.append(external("Sitzbezug",seat[1]));
    if (seat[2]) note(seat[2]);
    if (seat[0].includes("ARTICO")) note("ARTICO ist eine mögliche Ledernachbildung. Bezug beim konkreten Angebot prüfen.");
  }
  if (service) links.append(external(service[1],service[2]));
  if (benchmark) {
    links.append(external("ADAC · Versicherung","https://www.adac.de/rund-ums-fahrzeug/autokatalog/marken-modelle/"+benchmark[1]));
    if (benchmark[2]) note("Versicherung · "+benchmark[2]);
  }
  if (highway[id]) links.append(external("Autobahn · 110 km/h",highway[id][0]));
  note("Sommer und Winter sind Schätzungen bei 110 km/h. Der ADAC-Wert umfasst Haftpflicht und Vollkasko bei 100 %. Die Versicherungsprognose basiert auf dem ID.4-Beitrag unter Kosten.");
  dialog.scrollTop = 0;
  dialog.showModal();
}

function createRow(vehicle) {
  const model = models[vehicle.key];
  const row = make("tr");
  if (vehicle.key === "id4-2022") {
    row.id = "mein-id4";
    row.className = "own-row";
  }
  const heading = make("th");
  heading.scope = "row";
  const details = make("button", "", "model-heading");
  details.type = "button";
  details.setAttribute("aria-haspopup", "dialog");
  details.setAttribute("aria-label", `Details zu ${vehicle.name}`);
  details.addEventListener("click", () => openDetails(vehicle));

  const photo = make("img", "", "thumb");
  photo.src = file(vehicle);
  photo.alt = "";
  photo.width = 78;
  photo.height = 51;
  photo.loading = "lazy";
  const caption = make("span", vehicle.title);
  if (vehicle.version) caption.append(make("small", vehicle.version));
  details.append(photo, caption);
  heading.append(details);
  row.append(heading);

  for (const [, value, note, offer] of stats(vehicle, columns[view])) {
    const cell = make("td");
    if (offer) {
      const link = external(value, offer.source, `Leasingangebot für ${vehicle.name}: ${value}`);
      link.classList.add("leasing-link");
      cell.append(link, make("small", `Stand ${offer.date}`));
    } else {
      cell.textContent = value;
    }
    if (note) cell.append(make("small", note));
    row.append(cell);
  }

  const links = make("td", "", "row-links");
  links.append(
    external("Modell", model.model, `Modellseite für ${vehicle.name} öffnen`),
    external("Hersteller", model.manufacturer, `Website von ${model.brand} öffnen`),
  );
  row.append(links);
  return row;
}

function compare(first, second) {
  const a = sort === "leasing" ? effectiveLeasingRate(first.leasing) : first[sort];
  const b = sort === "leasing" ? effectiveLeasingRate(second.leasing) : second[sort];
  if (a == null || b == null) return Number(a == null) - Number(b == null);
  const delta = typeof a === "string" ? collator.compare(a, b) : a - b;
  return delta * direction || first.id - second.id;
}

function normalize(text) {
  return text.toLowerCase().normalize("NFD").replace(/\p{Diacritic}/gu, "");
}

function render() {
  const search = normalize(query.value.trim());
  const visible = vehicles.filter((vehicle) => {
    const model = models[vehicle.key];
    if (view === "road" && byId("seats").checked && !/Kunstleder|ARTICO|Stoff/.test(vehicle.seat)) return false;
    return (!brand.value || model.brand === brand.value) &&
      search.split(/\s+/).every(word => normalize(`${vehicle.name} ${model.brand} ${vehicle.service || ""}`).includes(word));
  }).sort(compare);
  tableBody.replaceChildren(...visible.map(createRow));
  counts.textContent = `${visible.length} von ${vehicles.length} Einträgen`;
  empty.hidden = visible.length > 0;
  for (const button of headers) {
    const active = button.dataset.sort === sort;
    const heading = button.closest("th");
    if (active) heading.setAttribute("aria-sort", direction === 1 ? "ascending" : "descending");
    else heading.removeAttribute("aria-sort");
    button.querySelector("span").textContent = active ? (direction === 1 ? "↑" : "↓") : "↕";
  }
}

for (const btn of document.querySelectorAll("[data-view]")) btn.addEventListener("click",()=>setView(btn.dataset.view));
byId("seats").addEventListener("change", render);
byId("cost").addEventListener("input", () => {
  updateCosts();
  render();
});
query.addEventListener("input", render);
brand.addEventListener("change", render);
dialog.querySelector(".dialog-close").addEventListener("click", () => dialog.close());
document.querySelector(".my-car-link").addEventListener("click", () => {
  if (!document.getElementById("mein-id4")) {
    query.value = "";
    brand.value = "";
    byId("seats").checked = false;
    render();
  }
  document.querySelector("#mein-id4 .model-heading").focus({ preventScroll: true });
});

updateCosts();
setView(location.hash === "#kosten" ? "cost" : "spec");
window.addEventListener("hashchange", () => {
  if (location.hash === "#kosten") setView("cost");
});
