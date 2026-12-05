import { createMap } from "svg-dotted-map";

const { points, addMarkers } = createMap({
  width: 150,
  height: 75,
  mapSamples: 4500,
});

const markers = addMarkers(
  [
    {
      lat: 40.7128,
      lng: -74.006,
      size: 8,
    }, // New York
    {

      lat: 34.0522,
      lng: -118.2437,
    }, // Los Angeles
    {
      lat: 51.5074,
      lng: -0.1278,
    }, // London
    {
      lat: -33.8688,
      lng: 151.2093,
    }, // Sydney
  ]
);

export const DottedMap = () => {
  return (
    <svg viewBox={`0 0 150 75`} style={{ width: '100%', height: '100%' }}>
      {points.map((point) => {
        return (
          <circle
            cx={point.x}
            cy={point.y}
            r={0.25}
            fill="#ccc"
            key={point.x}
          />
        );
      })}
      {markers.map((marker) => {
        return (
          <circle
            cx={marker.x}
            cy={marker.y}
            r={marker.size ?? 0.25}
            fill="#000"
            key={marker.x}
          />
        );
      })}
    </svg>
  );
};
