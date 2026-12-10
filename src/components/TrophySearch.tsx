export function TrophySearch({
  value,
  onChange,
  matched,
  total,
}: {
  value: string;
  onChange: (value: string) => void;
  matched: number;
  total: number;
}) {
  const active = value.trim().length > 0;
  return (
    <div className="trophy-search">
      <div className={`search-box ${active ? "has-query" : ""}`}>
        <input
          className="search"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder="Search trophies"
          aria-label="Search trophies"
        />
        {active && (
          <button type="button" className="search-clear" onClick={() => onChange("")} aria-label="Clear trophy search">
            ×
          </button>
        )}
      </div>
      {active && (
        <span className="search-count">
          {matched} of {total}
        </span>
      )}
    </div>
  );
}
