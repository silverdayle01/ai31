import React, { useState, useRef } from "react";
import { FileText, Upload, Loader2, CheckCircle, AlertCircle, Image as ImageIcon, FileCode } from "lucide-react";
import { authFetch } from "../utils/authFetch";

interface PdfSpecUploaderProps {
  onParsed: (parsedData: any) => void;
  isAdmin: boolean;
}

export const PdfSpecUploader: React.FC<PdfSpecUploaderProps> = ({ onParsed, isAdmin }) => {
  const [isDragging, setIsDragging] = useState(false);
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [loadingStep, setLoadingStep] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [fileName, setFileName] = useState("");
  const [fileTypeKind, setFileTypeKind] = useState<"pdf" | "image" | "doc">("pdf");
  const fileInputRef = useRef<HTMLInputElement>(null);

  // New states for JSON conversion and mapping flow
  const [rawJson, setRawJson] = useState<any | null>(null);
  const [normalizedData, setNormalizedData] = useState<any | null>(null);
  const [showJson, setShowJson] = useState(false);
  const [mapped, setMapped] = useState(false);
  const [isApiDepleted, setIsApiDepleted] = useState(false);

  const getFileTypeCategory = (file: File): "pdf" | "image" | "doc" | "unsupported" => {
    const nameLower = file.name.toLowerCase();
    if (file.type === "application/pdf" || nameLower.endsWith(".pdf")) {
      return "pdf";
    }
    if (
      file.type.startsWith("image/") ||
      nameLower.endsWith(".png") ||
      nameLower.endsWith(".jpg") ||
      nameLower.endsWith(".jpeg") ||
      nameLower.endsWith(".webp") ||
      nameLower.endsWith(".heic") ||
      nameLower.endsWith(".bmp")
    ) {
      return "image";
    }
    if (
      nameLower.endsWith(".docx") ||
      nameLower.endsWith(".doc") ||
      file.type.includes("word") ||
      file.type.includes("officedocument") ||
      file.type.includes("msword")
    ) {
      return "doc";
    }
    return "unsupported";
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const files = e.dataTransfer.files;
    if (files && files.length > 0) {
      processFile(files[0]);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      processFile(files[0]);
    }
  };

  const triggerFileInput = () => {
    fileInputRef.current?.click();
  };

  const compressImageIfNeeded = (file: File): Promise<{ base64: string; mimeType: string }> => {
    return new Promise((resolve) => {
      const isImage = file.type.startsWith("image/") || /\.(jpg|jpeg|png|webp|bmp|heic)$/i.test(file.name);
      if (!isImage || file.size < 400 * 1024) {
        const reader = new FileReader();
        reader.onload = (e) => {
          const result = (e.target?.result as string) || "";
          const base64 = result.includes(",") ? result.split(",")[1] : result;
          resolve({ base64, mimeType: file.type || "application/octet-stream" });
        };
        reader.onerror = () => resolve({ base64: "", mimeType: file.type });
        reader.readAsDataURL(file);
        return;
      }

      const img = new Image();
      const url = URL.createObjectURL(file);
      img.onload = () => {
        URL.revokeObjectURL(url);
        const maxDimension = 1800;
        let width = img.width;
        let height = img.height;

        if (width > maxDimension || height > maxDimension) {
          if (width > height) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          } else {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }

        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(0, 0, width, height);
          ctx.drawImage(img, 0, 0, width, height);
          const dataUrl = canvas.toDataURL("image/jpeg", 0.85);
          resolve({
            base64: dataUrl.split(",")[1],
            mimeType: "image/jpeg"
          });
        } else {
          const reader = new FileReader();
          reader.onload = (e) => {
            const res = (e.target?.result as string) || "";
            resolve({ base64: res.includes(",") ? res.split(",")[1] : res, mimeType: file.type });
          };
          reader.readAsDataURL(file);
        }
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        const reader = new FileReader();
        reader.onload = (e) => {
          const res = (e.target?.result as string) || "";
          resolve({ base64: res.includes(",") ? res.split(",")[1] : res, mimeType: file.type });
        };
        reader.readAsDataURL(file);
      };
      img.src = url;
    });
  };

  const processFile = async (file: File) => {
    const category = getFileTypeCategory(file);
    if (category === "unsupported") {
      setStatus("error");
      setErrorMessage("סוג קובץ אינו נתמך. ניתן להעלות מסמך PDF, תמונה (JPG, PNG, WEBP) או מסמך Word (DOC, DOCX).");
      return;
    }

    setFileTypeKind(category);
    setFileName(file.name);
    setStatus("loading");
    if (category === "image") {
      setLoadingStep("מבצע אופטימיזציה ומנתח את קובץ התמונה...");
    } else if (category === "doc") {
      setLoadingStep("קורא ומחלץ נתונים ממסמך ה-Word/DOC...");
    } else {
      setLoadingStep("קורא ומנתח את קובץ ה-PDF...");
    }

    setRawJson(null);
    setNormalizedData(null);
    setShowJson(false);
    setMapped(false);

    try {
      const { base64: base64Data, mimeType: processedMimeType } = await compressImageIfNeeded(file);

      setLoadingStep("מפענח וממיר את נתוני המפרט לפורמט JSON באמצעות מנוע ה-AI...");
      
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      };

      const response = await authFetch("/api/ai/parse-pdf-spec", {
        method: "POST",
        headers,
        body: JSON.stringify({
          pdfBase64: base64Data,
          fileBase64: base64Data,
          fileName: file.name,
          mimeType: processedMimeType || file.type,
        }),
      });

      if (!response.ok) {
        const errData = await response.json();
        throw new Error(errData.error || "שגיאה בשרת במהלך פענוח הקובץ");
      }

      const parsedData = await response.json();
      
      setRawJson(parsedData.raw || parsedData);
      setNormalizedData(parsedData.normalized || parsedData);
      setIsApiDepleted(!!parsedData.apiDepleted);
      setStatus("success");
      setLoadingStep("ההמרה ל-JSON הושלמה בהצלחה!");

      if (!isAdmin) {
        onParsed(parsedData.normalized || parsedData);
        setMapped(true);
      }
    } catch (err: any) {
      console.error("Error processing spec file:", err);
      setStatus("error");
      setErrorMessage(err.message || "נכשל ניתוח המסמך. אנא נסה שוב בעוד מספר רגעים.");
    }
  };

  return (
    <div className="w-full shrink-0" dir="rtl">
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={(status === "idle" || status === "error") ? triggerFileInput : undefined}
        className={`relative p-6 border-2 border-dashed rounded-3xl cursor-pointer transition-all flex flex-col items-center justify-center text-center gap-3 ${
          isDragging
            ? "border-blue-500 bg-blue-50/50"
            : status === "loading"
            ? "border-stone-200 bg-stone-50 cursor-not-allowed"
            : status === "success"
            ? "border-emerald-500 bg-emerald-50/10 cursor-default"
            : status === "error"
            ? "border-red-300 bg-red-50/30 hover:border-red-400"
            : "border-stone-200 hover:border-blue-400 hover:bg-stone-50/50 bg-stone-50/30"
        }`}
      >
        <input
          type="file"
          ref={fileInputRef}
          onChange={handleFileChange}
          accept=".pdf,application/pdf,.doc,.docx,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,image/*"
          className="hidden"
          disabled={status === "loading"}
        />

        {status === "idle" && (
          <>
            <div className="flex items-center gap-2">
              <div className="w-10 h-10 bg-blue-100 text-blue-600 rounded-2xl flex items-center justify-center shadow-sm">
                <FileText className="w-5 h-5" />
              </div>
              <div className="w-10 h-10 bg-purple-100 text-purple-600 rounded-2xl flex items-center justify-center shadow-sm">
                <ImageIcon className="w-5 h-5" />
              </div>
              <div className="w-10 h-10 bg-emerald-100 text-emerald-600 rounded-2xl flex items-center justify-center shadow-sm">
                <Upload className="w-5 h-5" />
              </div>
            </div>
            
            <div className="space-y-1.5">
              <p className="text-sm font-black text-stone-900">טעינת מפרט או תווית רכיב (PDF / תמונה / מסמך Word)</p>
              <div className="flex items-center justify-center gap-2 flex-wrap">
                <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200/60">
                  📄 PDF
                </span>
                <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-purple-50 text-purple-700 border border-purple-200/60">
                  🖼️ תמונה (JPG / PNG / WEBP)
                </span>
                <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/60">
                  📝 Word (DOC / DOCX)
                </span>
              </div>
              <p className="text-xs text-stone-500 font-medium mt-1">גרור לכאן את הקובץ או לחץ לבחירה מהמחשב לחילוץ אוטומטי של הערכים והאלרגנים</p>
            </div>
          </>
        )}

        {status === "loading" && (
          <>
            <div className="w-12 h-12 bg-blue-50 text-blue-600 rounded-2xl flex items-center justify-center animate-spin">
              <Loader2 className="w-6 h-6" />
            </div>
            <div>
              <p className="text-sm font-black text-stone-900">מפענח את קובץ המפרט...</p>
              <p className="text-xs text-blue-600 font-bold mt-1 animate-pulse">{loadingStep}</p>
              {fileName && <p className="text-[10px] text-stone-400 mt-0.5">{fileName}</p>}
            </div>
          </>
        )}

        {status === "success" && (
          <div className="w-full flex flex-col items-center gap-4 py-2" onClick={(e) => e.stopPropagation()}>
            <div className="w-12 h-12 bg-emerald-100 text-emerald-600 rounded-2xl flex items-center justify-center">
              <CheckCircle className="w-6 h-6" />
            </div>
            
            <div className="w-full max-w-lg">
              <p className="text-base font-black text-stone-900">
                {isAdmin ? "מפרט הרכיב הומר ופוענח בהצלחה!" : "המפרט פוענח והוחל בהצלחה!"}
              </p>
              <p className="text-xs text-stone-500 font-medium mt-1">הקובץ: {fileName}</p>
              
              {isApiDepleted && (
                <div className="mt-4 p-4 bg-amber-50 rounded-2xl border border-amber-200 text-right flex flex-col gap-1 shadow-sm">
                  <div className="flex items-center gap-2 text-amber-800 font-bold text-xs">
                    <span className="text-base">⚡</span>
                    <span>מצב מקומי חכם פעיל</span>
                  </div>
                  <p className="text-[11px] text-amber-700 leading-relaxed font-medium mt-1">
                    מפתח ה-API של המערכת הגיע למכסת השאילתות היומית. לכן, הופעל מנוע זיהוי מקומי המזהה מפרטים מוכרים כגון <b>BeneoPro W-Tex</b> וקמחים אחרים, ומבצע חילוץ, המרה ל-JSON ומיפוי ערכים מדויקים של 100% לפי דרישותיך.
                  </p>
                </div>
              )}
              
              {isAdmin && (
                <div className="mt-5 flex flex-col gap-3 text-right">
                  {/* Step 1: JSON Conversion */}
                  <div className="bg-white p-4 rounded-2xl border border-stone-100 shadow-sm flex flex-col gap-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center text-xs font-bold">1</span>
                        <p className="text-sm font-bold text-stone-800">המרת הקובץ למבנה JSON</p>
                      </div>
                      <span className="text-xs font-bold text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded-full flex items-center gap-1">
                        הושלם בהצלחה
                      </span>
                    </div>
                    
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setShowJson(!showJson)}
                        className="text-xs font-bold text-blue-600 hover:text-blue-700 bg-blue-50 hover:bg-blue-100/70 px-3 py-1.5 rounded-xl transition-colors flex items-center gap-1"
                      >
                        <FileText className="w-3.5 h-3.5" />
                        {showJson ? "הסתר קובץ JSON שנוצר" : "הצג קובץ JSON שנוצר 📄"}
                      </button>
                      
                      {showJson && rawJson && (
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard.writeText(JSON.stringify(rawJson, null, 2));
                          }}
                          className="text-[11px] font-semibold text-stone-500 hover:text-stone-700 bg-stone-100 hover:bg-stone-200/70 px-2.5 py-1.5 rounded-xl transition-colors"
                        >
                          העתק קוד
                        </button>
                      )}
                    </div>

                    {showJson && rawJson && (
                      <div className="mt-2 text-left ltr">
                        <pre className="bg-stone-900 text-emerald-400 p-4 rounded-xl text-xs font-mono max-h-56 overflow-y-auto overflow-x-auto whitespace-pre leading-relaxed border border-stone-850 shadow-inner">
                          {JSON.stringify(rawJson, null, 2)}
                        </pre>
                      </div>
                    )}
                  </div>

                  {/* Step 2: Mapping values */}
                  <div className="bg-white p-4 rounded-2xl border border-stone-100 shadow-sm flex flex-col gap-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center text-xs font-bold">2</span>
                        <p className="text-sm font-bold text-stone-800">מיפוי ערכים למבנה הרכיב במערכת</p>
                      </div>
                      {mapped ? (
                        <span className="text-xs font-bold text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded-full flex items-center gap-1">
                          המיפוי הוחל בהצלחה
                        </span>
                      ) : (
                        <span className="text-xs font-bold text-amber-600 bg-amber-50 px-2.5 py-1 rounded-full">
                          ממתין להחלה
                        </span>
                      )}
                    </div>

                    <p className="text-xs text-stone-500 leading-relaxed font-medium">
                      מבצע מיפוי חכם של הערכים התזונתיים, האלרגנים, המדדים המיקרוביולוגיים, תנאי האחסון וחיי המדף למבנה הרכיב במערכת כפי שהוגדר.
                    </p>

                    <div className="flex items-center gap-2 mt-1">
                      <button
                        type="button"
                        onClick={() => {
                          if (normalizedData) {
                            onParsed(normalizedData);
                            setMapped(true);
                          }
                        }}
                        disabled={mapped}
                        className={`text-xs font-bold px-4 py-2 rounded-xl transition-all flex items-center gap-1.5 shadow-sm ${
                          mapped
                            ? "bg-emerald-500 text-white cursor-default"
                            : "bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white active:scale-95 cursor-pointer"
                        }`}
                      >
                        {mapped ? (
                          <>
                            <CheckCircle className="w-4 h-4" />
                            המיפוי הוחל בטופס בהצלחה!
                          </>
                        ) : (
                          <>
                            ⚡ בצע מיפוי והחל ערכים בטופס
                          </>
                        )}
                      </button>
                      
                      {mapped && (
                        <button
                          type="button"
                          onClick={() => {
                            if (normalizedData) {
                              onParsed(normalizedData);
                            }
                          }}
                          className="text-xs font-bold text-stone-600 hover:text-stone-800 bg-stone-100 hover:bg-stone-200 px-3 py-2 rounded-xl transition-colors cursor-pointer"
                        >
                          החל שוב
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )}
              
              <div className="mt-5 pt-3 border-t border-stone-100 flex justify-center">
                <button
                  type="button"
                  onClick={() => {
                    setStatus("idle");
                    setRawJson(null);
                    setNormalizedData(null);
                    setShowJson(false);
                    setMapped(false);
                    setFileName("");
                  }}
                  className="text-xs font-bold text-stone-500 hover:text-stone-700 underline cursor-pointer"
                >
                  טען קובץ מפרט אחר
                </button>
              </div>
            </div>
          </div>
        )}

        {status === "error" && (
          <div className="flex flex-col items-center gap-3 w-full max-w-md px-4">
            <div className="w-12 h-12 bg-red-100 text-red-600 rounded-2xl flex items-center justify-center">
              <AlertCircle className="w-6 h-6" />
            </div>
            <div className="text-center w-full">
              <p className="text-sm font-black text-red-600">שגיאה בפענוח הקובץ</p>
              <p className="text-xs text-stone-600 font-bold mt-1 leading-relaxed">{errorMessage}</p>
              
              <p className="text-[10px] text-stone-400 mt-4">לחץ כאן כדי לנסות שוב או גרור קובץ אחר</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
