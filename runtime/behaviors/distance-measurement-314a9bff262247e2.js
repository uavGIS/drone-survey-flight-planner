export default async function install(app) {
  const [DistanceMeasurement2DViewModel, Expand] = await Promise.all([
    app.import("esri/widgets/DistanceMeasurement2D/DistanceMeasurement2DViewModel"),
    app.import("esri/widgets/Expand")
  ]);
  const measurement = new DistanceMeasurement2DViewModel({ view: app.view, unit: "imperial" });
  const content = document.createElement("div");
  content.style.display = "grid";
  content.style.gap = "8px";
  content.style.padding = "10px";
  content.style.width = "210px";
  content.style.background = "var(--app-surface-raised)";
  const button = document.createElement("calcite-button");
  button.textContent = "Measure distance";
  button.setAttribute("icon-start", "measure");
  button.setAttribute("width", "full");
  const clear = document.createElement("calcite-button");
  clear.textContent = "Clear measurement";
  clear.setAttribute("icon-start", "erase");
  clear.setAttribute("appearance", "outline");
  clear.setAttribute("width", "full");
  const status = document.createElement("div");
  status.style.fontSize = "12px";
  status.style.color = "var(--app-text-muted)";
  status.textContent = "Select Measure distance, then draw a line on the map.";
  content.append(button, clear, status);
  const expand = new Expand({
    view: app.view,
    content,
    expanded: false,
    expandIcon: "measure",
    expandTooltip: "Measure distance",
    collapseTooltip: "Close measurement",
    group: "planner-tools"
  });
  app.view.ui.add(expand, "top-right");
  const begin = async () => {
    measurement.clear();
    status.textContent = "Click to start; double-click to finish.";
    await measurement.start();
    status.textContent = measurement.measurementLabel || "Measurement ready.";
  };
  const clearMeasure = () => { measurement.clear(); status.textContent = "Select Measure distance, then draw a line on the map."; };
  button.addEventListener("click", begin);
  clear.addEventListener("click", clearMeasure);
  const watch = measurement.watch("measurementLabel", value => { if (value) status.textContent = value; });
  app.onCleanup(() => {
    button.removeEventListener("click", begin);
    clear.removeEventListener("click", clearMeasure);
    watch.remove();
    measurement.clear();
    measurement.destroy();
    app.view.ui.remove(expand);
    expand.destroy();
    content.remove();
  });
}