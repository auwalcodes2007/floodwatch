import { Fragment, useEffect, useRef } from "react";
import L from "leaflet";
import { CircleMarker, GeoJSON, MapContainer, TileLayer, useMap } from "react-leaflet";

const ABUJA_CENTER = [9.0765, 7.3986];
const DEFAULT_ZOOM = 10;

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

function MapViewportController({ areas, selectedAreaId }) {
  const map = useMap();

  useEffect(() => {
    if (selectedAreaId === null) {
      map.flyTo(ABUJA_CENTER, DEFAULT_ZOOM, { duration: 0.45 });
      return;
    }

    const selectedArea = areas.find((area) => area.id === selectedAreaId);
    if (!selectedArea?.boundary) return;

    try {
      const bounds = L.geoJSON(selectedArea.boundary).getBounds();
      if (bounds.isValid()) {
        map.fitBounds(bounds, { padding: [48, 48], maxZoom: 12 });
      }
    } catch {
      // Ignore malformed boundary geometry and keep current viewport.
    }
  }, [areas, selectedAreaId, map]);

  return null;
}

export default function AbujaMap({
  areas,
  hotspotAreaIds,
  selectedAreaId,
  submissions,
  selectedSubmissionId,
  onSelectArea,
  onSelectSubmission,
  errorMessage,
}) {
  const lastPinClickAtRef = useRef(0);
  const geoJsonData = areas.length > 0 ? toFeatureCollection(areas) : null;

  function getAreaStyle(feature) {
    const areaId = feature.properties.id;
    const reportCount = feature.properties.report_count;
    const isHotspot = hotspotAreaIds.has(areaId);
    const isSelected = selectedAreaId === areaId;
    const isDimmed = selectedAreaId !== null && !isSelected;

    if (isHotspot) {
      return {
        color: "#D92D20",
        weight: isSelected ? 3.5 : 2.5,
        opacity: isDimmed ? 0.35 : 0.95,
        fillColor: "#D92D20",
        fillOpacity: isDimmed ? 0.05 : 0.2,
      };
    }

    if (reportCount > 0) {
      return {
        color: "#D97706",
        weight: isSelected ? 3 : 2,
        opacity: isDimmed ? 0.3 : 0.85,
        fillColor: "#F59E0B",
        fillOpacity: isDimmed ? 0.04 : 0.14,
      };
    }

    return {
      color: isSelected ? "#167D79" : "#1A57A8",
      weight: isSelected ? 3 : 1.75,
      opacity: isDimmed ? 0.25 : 0.75,
      fillColor: isSelected ? "#167D79" : "#38BDF8",
      fillOpacity: isDimmed ? 0.03 : 0.08,
    };
  }

  function onEachArea(feature, layer) {
    const { id, name, report_count: reportCount } = feature.properties;
    const hotspotPrefix = hotspotAreaIds.has(id) ? "Hotspot · " : "";
    const label = reportCount === 1 ? "report" : "reports";
    layer.bindTooltip(`${name} (${hotspotPrefix}${reportCount} ${label})`, {
      sticky: true,
    });
    layer.on({
      click: (event) => {
        if (
          Date.now() - lastPinClickAtRef.current < 250 ||
          event.originalEvent?.target?.closest?.(".flood-pin-marker")
        ) {
          return;
        }
        onSelectArea?.(id);
      },
    });
  }

  const geoJsonKey = [
    selectedAreaId ?? "all",
    areas.map((a) => `${a.id}:${a.report_count}`).join(","),
    Array.from(hotspotAreaIds).sort().join(","),
  ].join("|");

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

        <MapViewportController areas={areas} selectedAreaId={selectedAreaId} />

        {geoJsonData && (
          <GeoJSON
            key={geoJsonKey}
            data={geoJsonData}
            style={getAreaStyle}
            onEachFeature={onEachArea}
          />
        )}

        {submissions.map((submission) => {
          const isSelected = submission.id === selectedSubmissionId;
          const isHiddenLocation = submission.hide_location;
          const fillColor = isHiddenLocation ? "#167D79" : "#D92D20";
          const handleMarkerClick = (event) => {
            lastPinClickAtRef.current = Date.now();
            L.DomEvent.stopPropagation(event);
            event.originalEvent?.stopPropagation?.();
            onSelectSubmission?.(submission.id);
          };

          return (
            <Fragment key={submission.id}>
              {isHiddenLocation && (
                <CircleMarker
                  center={[submission.latitude, submission.longitude]}
                  radius={16}
                  bubblingMouseEvents={false}
                  pathOptions={{
                    className: "flood-pin-marker",
                    color: "#167D79",
                    weight: 1.5,
                    dashArray: "4 4",
                    fillColor: "#167D79",
                    fillOpacity: 0.16,
                  }}
                  eventHandlers={{
                    click: handleMarkerClick,
                  }}
                />
              )}
              <CircleMarker
                center={[submission.latitude, submission.longitude]}
                radius={isSelected ? 10 : 8}
                bubblingMouseEvents={false}
                pathOptions={{
                  className: "flood-pin-marker",
                  color: isSelected ? "#142B45" : "#FFFFFF",
                  weight: isSelected ? 3.5 : 2.5,
                  fillColor,
                  fillOpacity: 1,
                }}
                eventHandlers={{
                  click: handleMarkerClick,
                }}
              />
            </Fragment>
          );
        })}
      </MapContainer>
    </main>
  );
}
