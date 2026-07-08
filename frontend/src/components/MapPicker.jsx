import React, { useEffect, useRef } from 'react';
import L from 'leaflet';

// Fix Leaflet marker icon asset path issue in Vite
import markerIcon2x from 'leaflet/dist/images/marker-icon-2x.png';
import markerIcon from 'leaflet/dist/images/marker-icon.png';
import markerShadow from 'leaflet/dist/images/marker-shadow.png';

delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: markerIcon2x,
  iconUrl: markerIcon,
  shadowUrl: markerShadow,
});

export default function MapPicker({ lat, lng, onChange }) {
  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const markerRef = useRef(null);

  useEffect(() => {
    if (mapContainerRef.current && !mapInstanceRef.current) {
      const initialLat = lat || 12.9716;
      const initialLng = lng || 77.5946;

      // Initialize Leaflet map
      const map = L.map(mapContainerRef.current).setView([initialLat, initialLng], 13);
      
      // Use dark themed map tiles to fit our premium aesthetics!
      L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
        attribution: '&copy; OpenStreetMap &copy; CARTO',
        subdomains: 'abcd',
        maxZoom: 20
      }).addTo(map);

      mapInstanceRef.current = map;

      // Put initial marker
      const marker = L.marker([initialLat, initialLng], { draggable: true }).addTo(map);
      markerRef.current = marker;

      // Trigger change on load
      onChange(initialLat, initialLng);

      // Handle marker drag
      marker.on('dragend', () => {
        const pos = marker.getLatLng();
        onChange(pos.lat, pos.lng);
      });

      // Handle map click
      map.on('click', (e) => {
        const { lat: clickLat, lng: clickLng } = e.latlng;
        marker.setLatLng([clickLat, clickLng]);
        onChange(clickLat, clickLng);
      });
    }

    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
        markerRef.current = null;
      }
    };
  }, []);

  // Update marker and map center when lat/lng props change from parent (like GPS capture)
  useEffect(() => {
    if (mapInstanceRef.current && lat && lng) {
      const currentMarkerLatLng = markerRef.current ? markerRef.current.getLatLng() : null;
      if (!currentMarkerLatLng || currentMarkerLatLng.lat !== lat || currentMarkerLatLng.lng !== lng) {
        if (markerRef.current) {
          markerRef.current.setLatLng([lat, lng]);
        }
        mapInstanceRef.current.setView([lat, lng], 15);
      }
    }
  }, [lat, lng]);

  return (
    <div className="relative">
      <div 
        ref={mapContainerRef} 
        className="h-64 w-full rounded-xl border border-white/10 overflow-hidden shadow-inner" 
        style={{ zIndex: 1 }}
      />
      <div className="absolute bottom-2 right-2 z-10 bg-black/60 backdrop-blur-md px-2.5 py-1 rounded text-[10px] text-gray-400 font-mono border border-white/5 pointer-events-none">
        lat: {lat?.toFixed(4)}, lng: {lng?.toFixed(4)}
      </div>
    </div>
  );
}
