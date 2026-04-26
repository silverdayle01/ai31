export const cleanFirestoreData = (data: any): any => {
  if (data === null || typeof data !== 'object') return data;
  
  const clean: any = Array.isArray(data) ? [] : {};
  
  Object.keys(data).forEach(key => {
    const value = data[key];
    if (value !== undefined) {
      clean[key] = cleanFirestoreData(value);
    }
  });
  
  return clean;
};
