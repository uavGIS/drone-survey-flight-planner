export default async function install(app) {
  const [Portal, FeatureLayer] = await Promise.all([
    app.import("esri/portal/Portal"),
    app.import("esri/layers/FeatureLayer")
  ]);
  const mount = app.getMount("planning-data");
  const portal = new Portal({ url: "https://publicsafety.maps.arcgis.com" });
  await portal.load();
  const state = { scope: "mine", query: "", rows: [] };
  const style = document.createElement("style");
  style.textContent = `#app-mount-planning-data .data-stack{display:grid;gap:8px}#app-mount-planning-data .data-row{display:grid;grid-template-columns:1fr auto;gap:8px;align-items:center}#app-mount-planning-data .data-note{font-size:12px;color:var(--app-text-muted);line-height:1.35}#app-mount-planning-data .data-results{display:grid;gap:6px;max-height:230px;overflow:auto}#app-mount-planning-data .data-item{display:grid;grid-template-columns:1fr auto;gap:6px;padding:7px;border:1px solid var(--app-border-subtle);border-radius:var(--app-radius)}#app-mount-planning-data .data-title{font-size:13px;color:var(--app-text)}`;
  const make = (tag, text) => { const el = document.createElement(tag); if (text) el.textContent = text; return el; };
  const select = document.createElement("calcite-select");
  select.setAttribute("label", "Source");
  for (const [value, label] of [["mine", "My ArcGIS content"], ["living", "Living Atlas"]]) { const option = document.createElement("calcite-option"); option.value = value; option.textContent = label; select.append(option); }
  const search = document.createElement("calcite-input-text"); search.setAttribute("placeholder", "Search layers, e.g. parcels or land cover"); search.setAttribute("clearable", ""); search.setAttribute("icon", "magnifying-glass");
  const find = document.createElement("calcite-button"); find.textContent = "Find layers"; find.setAttribute("icon-start", "magnifying-glass"); find.setAttribute("width", "full");
  const note = make("div", "Search your content or Living Atlas for a feature layer. Loaded polygon layers can be used as snapping guides while drawing a mission area."); note.className = "data-note";
  const results = make("div"); results.className = "data-results";
  const root = make("div"); root.className = "data-stack";
  const sourceField = make("label", "Layer source"); sourceField.className = "data-note"; sourceField.append(select);
  root.append(sourceField, search, find, note, results); mount.replaceChildren(style, root);
  async function loadLayer(item) {
    const id = `planning-${item.id}`;
    const existing = app.layers[id];
    if (existing) { existing.visible = true; note.textContent = `${item.title} is already available for planning and snapping.`; return; }
    const layer = new FeatureLayer({ id, portalItem: { id: item.id, portal: portal }, title: item.title, opacity: 0.7 });
    await layer.load();
    if (!layer.geometryType) throw new Error("This item does not provide a spatial feature layer.");
    app.map.add(layer);
    note.textContent = layer.geometryType === "polygon" ? `${item.title} loaded. Draw an area and snap to its polygon edges or vertices.` : `${item.title} loaded as a planning reference layer.`;
  }
  function renderRows(items) {
    results.replaceChildren();
    if (!items.length) { results.append(make("div", "No matching feature layers found.")); return; }
    for (const item of items) {
      const row = make("div"); row.className = "data-item";
      const details = make("div"); const name = make("div", item.title); name.className = "data-title"; const meta = make("div", `${item.type}${item.owner ? ` • ${item.owner}` : ""}`); meta.className = "data-note"; details.append(name, meta);
      const add = document.createElement("calcite-button"); add.textContent = "Load"; add.setAttribute("scale", "s"); add.setAttribute("appearance", "outline");
      const onLoad = async () => { add.loading = true; try { await loadLayer(item); add.textContent = "Loaded"; add.disabled = true; } catch (error) { note.textContent = error.message || "Layer could not be loaded."; } finally { add.loading = false; } };
      add.addEventListener("click", onLoad); app.onCleanup(() => add.removeEventListener("click", onLoad)); row.append(details, add); results.append(row);
    }
  }
  async function runSearch() {
    find.loading = true; results.replaceChildren(); note.textContent = "Searching ArcGIS…";
    try {
      state.scope = select.value || "mine"; state.query = (search.value || "").trim();
      const clauses = [state.query ? `(${state.query})` : "*", "(type:\"Feature Service\" OR type:\"Feature Collection\")"];
      if (state.scope === "mine") clauses.push(`owner:${portal.user.username}`); else clauses.push("group:47dd57c9a59d458c86d3d6b978560088");
      const response = await portal.queryItems({ query: clauses.join(" AND "), num: 20, sortField: "modified", sortOrder: "desc" });
      state.rows = response.results || []; renderRows(state.rows);
      note.textContent = `${state.rows.length} matching layer${state.rows.length === 1 ? "" : "s"}. Load one to add it as a planning reference.`;
    } catch (error) { note.textContent = error.message || "Layer search was unavailable."; } finally { find.loading = false; }
  }
  const onFind = () => { void runSearch(); };
  find.addEventListener("click", onFind);
  search.addEventListener("calciteInputTextChange", event => { if (!event.target.value) state.query = ""; });
  app.onCleanup(() => { find.removeEventListener("click", onFind); });
}