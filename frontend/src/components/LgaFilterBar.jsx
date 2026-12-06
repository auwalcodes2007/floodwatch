export default function LgaFilterBar({
  areas,
  hotspotAreaIds,
  selectedAreaId,
  onSelectArea,
  totalActiveReports,
  activeLgaCount,
}) {
  if (areas.length === 0) return null;

  return (
    <div className="map-filter-dock" aria-label="Filter map by Area Council">
      <div className="lga-chip-row">
        <button
          type="button"
          className={`lga-chip ${selectedAreaId === null ? "lga-chip--active" : ""}`}
          onClick={() => {
            if (selectedAreaId !== null) {
              onSelectArea(selectedAreaId);
            }
          }}
        >
          <span>All LGAs</span>
          <span className="lga-chip-count">{totalActiveReports}</span>
        </button>

        {areas.map((area) => {
          const isSelected = selectedAreaId === area.id;
          const isHotspot = hotspotAreaIds.has(area.id);
          return (
            <button
              key={area.id}
              type="button"
              className={`lga-chip ${isSelected ? "lga-chip--active" : ""} ${
                isHotspot ? "lga-chip--hotspot" : ""
              }`}
              onClick={() => onSelectArea(area.id)}
              title={
                isHotspot
                  ? `${area.name}: Hotspot (${area.report_count} reports)`
                  : `${area.name}: ${area.report_count} reports`
              }
            >
              {isHotspot && <span className="hotspot-dot" aria-hidden="true" />}
              <span>{area.name}</span>
              <span className="lga-chip-count">{area.report_count}</span>
            </button>
          );
        })}
      </div>

      {activeLgaCount > 1 && (
        <div className="multi-lga-note">
          Active flooding spans <strong>{activeLgaCount} Area Councils</strong> — each LGA
          is counted separately.
        </div>
      )}
    </div>
  );
}
