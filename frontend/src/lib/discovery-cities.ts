// Approximate centers adapted from GeoNames cities15000 (CC BY 4.0).
// https://www.geonames.org/export/ · https://creativecommons.org/licenses/by/4.0/
type City = [name: string, latitude: number, longitude: number];

export const CITY_GROUPS: { label: string; cities: City[] }[] = [
  { label: "Maharashtra", cities: [
    ["Mumbai", 19.073, 72.883], ["Pune", 18.52, 73.855], ["Nagpur", 21.146, 79.085], ["Nashik", 19.997, 73.791],
  ] },
  { label: "Karnataka", cities: [
    ["Bangalore", 12.972, 77.594], ["Mysuru", 12.298, 76.639], ["Hubli", 15.348, 75.134], ["Mangalore", 12.917, 74.856],
  ] },
  { label: "Delhi NCR", cities: [
    ["Delhi", 28.652, 77.231], ["Noida", 28.58, 77.33], ["Gurugram", 28.46, 77.026], ["Faridabad", 28.411, 77.313],
  ] },
  { label: "Tamil Nadu", cities: [
    ["Chennai", 13.088, 80.278], ["Coimbatore", 11.006, 76.966], ["Madurai", 9.919, 78.12], ["Trichy", 10.816, 78.697],
  ] },
  { label: "Telangana", cities: [["Hyderabad", 17.384, 78.456], ["Warangal", 18, 79.583]] },
  { label: "West Bengal", cities: [["Kolkata", 22.563, 88.363]] },
  { label: "Gujarat", cities: [
    ["Ahmedabad", 23.026, 72.587], ["Surat", 21.196, 72.83], ["Vadodara", 22.299, 73.208], ["Rajkot", 22.292, 70.793],
  ] },
  { label: "Rajasthan", cities: [
    ["Jaipur", 26.92, 75.788], ["Udaipur", 24.586, 73.713], ["Jodhpur", 26.268, 73.006],
  ] },
  { label: "Other Cities", cities: [
    ["Lucknow", 26.839, 80.923], ["Chandigarh", 30.736, 76.788], ["Bhopal", 23.255, 77.403],
    ["Indore", 22.718, 75.833], ["Kochi", 9.94, 76.26], ["Goa", 15.389, 73.815],
    ["Patna", 25.594, 85.136], ["Bhubaneswar", 20.272, 85.834], ["Guwahati", 26.184, 91.746], ["Dehradun", 30.324, 78.034],
  ] },
  { label: "International", cities: [
    ["San Francisco", 37.775, -122.419], ["New York", 40.714, -74.006], ["London", 51.509, -0.126],
    ["Singapore", 1.29, 103.85], ["Dubai", 25.077, 55.309], ["Berlin", 52.524, 13.411],
    ["Toronto", 43.653, -79.384], ["Tokyo", 35.69, 139.692], ["Sydney", -33.868, 151.207],
  ] },
];

// Only the selected filter name leaves the browser. Don't silently pick a distant city.
export function nearestCity({ latitude, longitude }: Pick<GeolocationCoordinates, "latitude" | "longitude">) {
  const radians = Math.PI / 180;
  let nearest: string | null = null;
  let limitKm = 50;
  for (const { cities } of CITY_GROUPS) {
    for (const [name, lat, lon] of cities) {
      // Local equirectangular distance is sufficient within the search radius.
      const east = (longitude - lon) * Math.cos((latitude + lat) / 2 * radians);
      const distanceKm = 6371 * radians * Math.hypot(latitude - lat, east);
      if (distanceKm <= limitKm) {
        nearest = name;
        limitKm = distanceKm;
      }
    }
  }
  return nearest;
}
