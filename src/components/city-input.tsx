import type { ComponentProps } from "react";

import { Input } from "@/components/ui/input";
import { CITIES } from "@/lib/cities";

/** Normal text input with browser autocomplete suggestions from `lib/cities.ts`. */
export function CityInput(props: ComponentProps<typeof Input>) {
  return (
    <>
      <Input list="city-options" autoComplete="off" {...props} />
      <datalist id="city-options">
        {CITIES.map((city) => (
          <option key={city} value={city} />
        ))}
      </datalist>
    </>
  );
}
