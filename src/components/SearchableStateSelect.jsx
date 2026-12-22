import { useEffect, useId, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import "./SearchableStateSelect.css";

const INDIAN_STATES_AND_TERRITORIES = [
  "Andaman and Nicobar Islands",
  "Andhra Pradesh",
  "Arunachal Pradesh",
  "Assam",
  "Bihar",
  "Chandigarh",
  "Chhattisgarh",
  "Dadra and Nagar Haveli and Daman and Diu",
  "Delhi",
  "Goa",
  "Gujarat",
  "Haryana",
  "Himachal Pradesh",
  "Jammu and Kashmir",
  "Jharkhand",
  "Karnataka",
  "Kerala",
  "Ladakh",
  "Lakshadweep",
  "Madhya Pradesh",
  "Maharashtra",
  "Manipur",
  "Meghalaya",
  "Mizoram",
  "Nagaland",
  "Odisha",
  "Puducherry",
  "Punjab",
  "Rajasthan",
  "Sikkim",
  "Tamil Nadu",
  "Telangana",
  "Tripura",
  "Uttar Pradesh",
  "Uttarakhand",
  "West Bengal",
];

const SearchableStateSelect = ({ value, onChange, placeholder = "Select state" }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState("");
  const containerRef = useRef(null);
  const searchRef = useRef(null);
  const listId = useId();

  const states = value && !INDIAN_STATES_AND_TERRITORIES.includes(value)
    ? [value, ...INDIAN_STATES_AND_TERRITORIES]
    : INDIAN_STATES_AND_TERRITORIES;
  const filteredStates = states.filter((state) =>
    state.toLowerCase().includes(search.trim().toLowerCase())
  );

  useEffect(() => {
    if (isOpen) searchRef.current?.focus();
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const handlePointerDown = (event) => {
      if (!containerRef.current?.contains(event.target)) setIsOpen(false);
    };
    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, [isOpen]);

  const selectState = (state) => {
    onChange(state);
    setSearch("");
    setIsOpen(false);
  };

  return (
    <div className="searchable-state-select" ref={containerRef}>
      <button
        type="button"
        className="searchable-state-trigger"
        onClick={() => {
          setSearch("");
          setIsOpen((open) => !open);
        }}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-controls={listId}
      >
        <span className={value ? "" : "searchable-state-placeholder"}>
          {value || placeholder}
        </span>
        <ChevronDown size={16} aria-hidden="true" />
      </button>
      {isOpen && (
        <div className="searchable-state-menu">
          <input
            ref={searchRef}
            className="searchable-state-search"
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Escape") setIsOpen(false);
            }}
            placeholder="Search states..."
            aria-label="Search states"
          />
          <div className="searchable-state-options" id={listId} role="listbox">
            {filteredStates.length ? filteredStates.map((state) => (
              <button
                type="button"
                role="option"
                aria-selected={value === state}
                className={`searchable-state-option${value === state ? " selected" : ""}`}
                key={state}
                onClick={() => selectState(state)}
              >
                {state}
              </button>
            )) : (
              <p className="searchable-state-empty">No states found.</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default SearchableStateSelect;
