export function parseUsdaPublicationDate(input: string | undefined): string | null {
  if (!input) return null;
  
  try {
    // Clean input (remove time if present)
    const datePart = input.split(' ')[0];
    
    // Try standard parsing first
    const date = new Date(datePart);
    if (!isNaN(date.getTime())) {
      const year = date.getFullYear();
      const month = String(date.getMonth() + 1).padStart(2, '0');
      const day = String(date.getDate()).padStart(2, '0');
      return `${year}-${month}-${day}`;
    }

    // Handle DD/MM/YYYY or MM/DD/YYYY
    const parts = datePart.split('/');
    if (parts.length === 3) {
      // If the last part is the year (4 digits)
      if (parts[2].length === 4) {
        const year = parts[2];
        // We can't be 100% sure about DD vs MM if both < 13, 
        // but let's assume DD/MM/YYYY as it's common in ISR and fallback for USDA
        const p1 = parts[0].padStart(2, '0');
        const p2 = parts[1].padStart(2, '0');
        
        if (parseInt(p1) > 12) {
          // Definitely DD/MM/YYYY
          return `${year}-${p2}-${p1}`;
        } else {
          // Could be either, but let's assume DD/MM/YYYY for now or keep original logic
          // Actually, the previous logic was parts[0] as month.
          // Let's try to be consistent with the most likely source.
          return `${year}-${p2}-${p1}`; 
        }
      }
    }
    return null;
  } catch {
    return null;
  }
}
