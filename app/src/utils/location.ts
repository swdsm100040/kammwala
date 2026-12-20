import { GeoLocation } from '../types';

export async function detectCurrentLocation(fallbackCity = 'Mumbai'): Promise<GeoLocation> {
  const geo = (globalThis as any)?.navigator?.geolocation;
  if (!geo) {
    return {
      lat: 19.1363,
      lng: 72.8277,
      city: fallbackCity,
      pincode: '400053',
      fullAddress: `Detected Location, ${fallbackCity}`,
    };
  }

  return new Promise((resolve) => {
    const timer = setTimeout(() => {
      resolve({
        lat: 19.1363,
        lng: 72.8277,
        city: fallbackCity,
        pincode: '400053',
        fullAddress: `Auto GPS (${fallbackCity})`,
      });
    }, 6500);

    geo.getCurrentPosition(
      async (pos: any) => {
        clearTimeout(timer);
        const lat = Number(pos.coords.latitude.toFixed(5));
        const lng = Number(pos.coords.longitude.toFixed(5));
        try {
          const resp = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}`
          );
          const data = await resp.json();
          const addr = data?.address || {};
          const city =
            addr.city || addr.town || addr.village || addr.state_district || fallbackCity;
          const pincode = String(addr.postcode || '400053').slice(0, 6);
          resolve({
            lat,
            lng,
            city,
            pincode,
            fullAddress: data?.display_name || `GPS (${lat}, ${lng}), ${city}`,
          });
        } catch {
          resolve({
            lat,
            lng,
            city: fallbackCity,
            pincode: '400053',
            fullAddress: `GPS (${lat}, ${lng}), ${fallbackCity}`,
          });
        }
      },
      () => {
        clearTimeout(timer);
        resolve({
          lat: 19.1363,
          lng: 72.8277,
          city: fallbackCity,
          pincode: '400053',
          fullAddress: `Auto Location, ${fallbackCity}`,
        });
      },
      { enableHighAccuracy: false, timeout: 6000, maximumAge: 60000 }
    );
  });
}
