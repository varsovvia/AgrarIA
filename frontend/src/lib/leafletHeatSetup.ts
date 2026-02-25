/** Ensures Leaflet is global before leaflet.heat loads (required by the plugin). */
import L from "leaflet";
(window as unknown as { L?: typeof L }).L = L;
import "leaflet.heat";
export { L };
