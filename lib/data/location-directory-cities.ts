/**
 * NOTE (2026-12-14): the live directory is now managed in Admin → Locations (backend seeded with
 * these cities). This list only feeds the built-in fallback in `locations.ts`; add new cities in
 * the Admin panel, not here.
 *
 * Extra cities for the /locations directory only (city + state, no map pins or neighborhoods).
 * Use this for states / cities that need a landing page but are not in the Pro Service Areas
 * neighborhood list (`city-service-areas.ts`). Order here does not matter: the directory sorts
 * states and cities A–Z. Duplicates of cities listed elsewhere are ignored.
 *
 * Added 2026-12-14 (client): the 6 states that had no city pages.
 */

export type DirectoryCity = { city: string; state: string };

const BY_STATE: Record<string, string[]> = {
  DE: [
    "Wilmington", "Dover", "Newark", "Middletown", "Bear", "Glasgow", "Brookside", "Hockessin", "Smyrna",
    "Milford", "Pike Creek Valley", "Claymont",
  ],
  ME: [
    "Portland", "Lewiston", "Bangor", "South Portland", "Auburn", "Scarborough", "Brunswick", "Sanford",
    "Biddeford", "Westbrook", "Saco", "Windham", "Gorham", "Augusta", "Waterville", "York", "Falmouth", "Orono",
    "Kennebunk", "Wells", "Kittery", "Standish", "Topsham",
  ],
  NH: [
    "Manchester", "Nashua", "Concord", "Dover", "Derry", "Rochester", "Salem", "Merrimack", "Londonderry",
    "Hudson", "Bedford", "Portsmouth", "Keene", "Goffstown", "Laconia", "Milford", "Windham", "Hampton", "Exeter",
    "Lebanon", "Hooksett", "Durham", "Pelham", "Claremont", "Somersworth", "Amherst", "Hanover", "Raymond",
    "Conway",
  ],
  VT: [
    "Burlington", "South Burlington", "Colchester", "Rutland", "Bennington", "Brattleboro", "Essex", "Hartford",
    "Essex Junction", "Milton",
  ],
  WV: [
    "Charleston", "Huntington", "Morgantown", "Parkersburg", "Wheeling", "Martinsburg", "Weirton", "Fairmont",
    "Beckley", "Clarksburg", "Teays Valley", "South Charleston", "Vienna", "St. Albans", "Cheat Lake",
  ],
  WY: [
    "Cheyenne", "Casper", "Gillette", "Laramie", "Rock Springs", "Sheridan", "Evanston", "Green River", "Riverton",
    "Jackson", "Cody",
  ],
};

export const DIRECTORY_CITIES: DirectoryCity[] = Object.entries(BY_STATE).flatMap(([state, cities]) =>
  cities.map((city) => ({ city, state })),
);
