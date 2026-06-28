export const cleanFirestoreData = (data: any): any => {
  if (data === null || typeof data !== 'object') return data;
  
  // Guard for special Firestore object classes (like Timestamp, FieldValue, etc.)
  if (data.constructor && (
    data.constructor.name === 'FieldValue' || 
    data.constructor.name === 'FieldValueImpl' || 
    data.constructor.name === 'Timestamp'
  )) {
    return data;
  }
  
  // Guard for general Firestore internal objects
  if (data._methodName || (data.nanoseconds !== undefined && data.seconds !== undefined)) {
    return data;
  }

  const clean: any = Array.isArray(data) ? [] : {};
  
  Object.keys(data).forEach(key => {
    const value = data[key];
    if (value !== undefined) {
      clean[key] = cleanFirestoreData(value);
    }
  });
  
  return clean;
};
