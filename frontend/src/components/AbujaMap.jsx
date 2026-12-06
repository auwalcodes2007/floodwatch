import { GeoJSON, MapContainer, TileLayer } from "react-leaflet";

const ABUJA_CENTER = [9.0765, 7.3986];
const DEFAULT_ZOOM = 10;

const LGA_STYLE = {
  color: "#0284c7",
  weight: 2,
  opacity: 0.85,
  fillColor: "#38bdf8",
  fillOpacity: 0.14,
};

function toFeatureCollection(areas) {
  return {
    type: "FeatureCollection",
    features: areas.map((area) => ({
      type: "Feature",
      properties: {
        id: area.id,
        name: area.name,
        report_count: area.report_count,
      },
      geometry: area.boundary,
    })),
  };
}

export default function AbujaMap({ areas, errorMessage }) {
  const geoJsonData = areas.length > 0 ? toFeatureCollection(areas) : null;

  function onEachArea(feature, layer) {
    const { name, report_count: reportCount } = feature.properties;
    layer.bindTooltip(`${name} (${reportCount} reports)`, {
      sticky: true,
    });
  }

  return (
    <main className="map-wrapper">
      {errorMessage && (
        <div className="map-banner map-banner--error" role="status">
          {errorMessage}
        </div>
      )}

      <MapContainer
        center={ABUJA_CENTER}
        zoom={DEFAULT_ZOOM}
        className="abuja-map"
        scrollWheelZoom={true}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        {geoJsonData && (
          <GeoJSON
            key={areas.map((a) => `${a.id}:${a.report_count}`).join(",")}
            data={geoJsonData}
            style={LGA_STYLE}
            onEachFeature={onEachArea}
          />
        )}
      </MapContainer>
    </main>
  );
}
