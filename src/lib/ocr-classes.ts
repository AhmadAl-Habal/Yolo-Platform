export type IdentifierConfig = { plateClasses: string[]; vehicleClasses: string[] };

/** Match only whole labels. Normalization is for suggestions, never for storage. */
export function suggestOcrClasses(classes: string[]) {
  const labels = [...new Set(classes)];
  const normalized = (name: string) => name.toLowerCase().replace(/[ _-]+/g, "");
  const plates = labels.filter(name => /^(?:(?:licen[cs]e|number|registration|vehicle|car)?plate)s?$/.test(normalized(name)));
  const vehicles = labels.filter(name => /^(?:vehicle|car|truck|motorcycle|motorbike|bus|van|automobile)s?$/.test(normalized(name)));
  const uniqueVehicles = new Set(vehicles.map(normalized));
  const certain = plates.length === 1 && vehicles.length > 0 && vehicles.length <= 10 && uniqueVehicles.size === vehicles.length;
  return {
    relevant: plates.length > 0 && labels.length > 1,
    certain,
    selection: { plateClasses: plates.length === 1 ? plates : [], vehicleClasses: certain ? vehicles : [] },
  };
}
