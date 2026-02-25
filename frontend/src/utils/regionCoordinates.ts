/** Region options for filtering (includes "All" for map). */
export const REGION_OPTIONS = ["All", "North", "South", "Central", "Unknown"] as const;

/** Region names without "All" (for form/select where "All" is not needed). */
export const REGION_OPTIONS_NO_ALL = ["Unknown", "North", "South", "Central"] as const;

/** Centroids for each region (lat, lng). Used for demo lat/lon and map fly-to. */
export const REGION_CENTROIDS: Record<string, [number, number]> = {
  North: [34.0, -118.0],
  South: [33.5, -117.5],
  Central: [34.2, -118.2],
  Unknown: [33.9, -117.9],
};

/** Sub-cluster offsets (dlat, dlng) near each main region. Used to spread demo incidents. */
export const REGION_SUB_CLUSTERS: Record<string, [number, number][]> = {
  North: [
    [0.025, -0.02],
    [-0.02, 0.018],
    [0.018, 0.025],
    [-0.015, -0.025],
    [0.03, 0.01],
    [-0.025, 0.01],
  ],
  South: [
    [0.02, 0.015],
    [-0.018, -0.02],
    [0.015, -0.022],
    [-0.022, 0.018],
    [0.025, 0.02],
    [-0.015, -0.015],
  ],
  Central: [
    [-0.02, 0.02],
    [0.018, -0.018],
    [-0.015, -0.02],
    [0.022, 0.015],
    [-0.025, -0.01],
    [0.01, -0.025],
  ],
  Unknown: [
    [0.015, 0.015],
    [-0.018, -0.018],
    [0.01, -0.01],
  ],
};
