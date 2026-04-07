import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";

interface ThemeContextType {
  primaryColor: string;
  setPrimaryColor: (color: string) => void;
  logoUrl: string;
  companyName: string;
  companyPhone: string;
}

const ThemeContext = createContext<ThemeContextType>({
  primaryColor: "#f97316",
  setPrimaryColor: () => {},
  logoUrl: "",
  companyName: "kaamvali.com",
  companyPhone: "",
});

export const useTheme = () => useContext(ThemeContext);

function hexToHsl(hex: string): string {
  const r = parseInt(hex.slice(1, 3), 16) / 255;
  const g = parseInt(hex.slice(3, 5), 16) / 255;
  const b = parseInt(hex.slice(5, 7), 16) / 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  let h = 0, s = 0;
  const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
    else if (max === g) h = ((b - r) / d + 2) / 6;
    else h = ((r - g) / d + 4) / 6;
  }
  return `${Math.round(h * 360)} ${Math.round(s * 100)}% ${Math.round(l * 100)}%`;
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [primaryColor, setPrimaryColor] = useState("#f97316");
  const [logoUrl, setLogoUrl] = useState("");
  const [companyName, setCompanyName] = useState("kaamvali.com");
  const [companyPhone, setCompanyPhone] = useState("");

  useEffect(() => {
    supabase.from("company_settings").select("primary_color, logo_url, company_name, company_phone").limit(1).maybeSingle().then(({ data }) => {
      if (data?.primary_color) setPrimaryColor(data.primary_color);
      if (data?.logo_url) setLogoUrl(data.logo_url);
      if (data?.company_name) setCompanyName(data.company_name);
      if (data?.company_phone) setCompanyPhone(data.company_phone);
    });
  }, []);

  useEffect(() => {
    if (primaryColor && primaryColor.startsWith("#") && primaryColor.length === 7) {
      const hsl = hexToHsl(primaryColor);
      document.documentElement.style.setProperty("--primary", hsl);
      document.documentElement.style.setProperty("--ring", hsl);
      document.documentElement.style.setProperty("--sidebar-primary", hsl);
      document.documentElement.style.setProperty("--sidebar-ring", hsl);
      document.documentElement.style.setProperty("--chart-1", hsl);
    }
  }, [primaryColor]);

  return (
    <ThemeContext.Provider value={{ primaryColor, setPrimaryColor, logoUrl, companyName, companyPhone }}>
      {children}
    </ThemeContext.Provider>
  );
}
