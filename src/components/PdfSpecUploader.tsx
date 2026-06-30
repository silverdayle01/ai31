import React, { useState, useRef } from "react";
import { FileText, Upload, Loader2, CheckCircle, AlertCircle } from "lucide-react";

interface PdfSpecUploaderProps {
  onParsed: (parsedData: any) => void;
}

export const PdfSpecUploader: React.FC<PdfSpecUploaderProps> = ({ onParsed }) => {
  const [isDragging, setIsDragging] = useState(false);
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [loadingStep, setLoadingStep] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [fileName, setFileName] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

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

  const processFile = (file: File) => {
    if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
      setStatus("error");
      setErrorMessage("אנא בחר קובץ PDF בלבד.");
      return;
    }

    setFileName(file.name);
    setStatus("loading");
    setLoadingStep("קורא את קובץ ה-PDF...");

    const reader = new FileReader();
    reader.onload = async (e) => {
      try {
        const result = e.target?.result as string;
        // Strip the data:application/pdf;base64, prefix
        const base64Data = result.split(",")[1];

        setLoadingStep("מפענח נתוני רכיב וממפה ערכים בבינה מלאכותית...");
        
        const customKey = localStorage.getItem("custom_gemini_api_key") || "";
        const headers: Record<string, string> = {
          "Content-Type": "application/json",
        };
        if (customKey) {
          headers["x-gemini-api-key"] = customKey;
        }

        const response = await fetch("/api/ai/parse-pdf-spec", {
          method: "POST",
          headers,
          body: JSON.stringify({
            pdfBase64: base64Data,
            fileName: file.name,
          }),
        });

        if (!response.ok) {
          const errData = await response.json();
          throw new Error(errData.error || "שגיאה בשרת במהלך פענוח הקובץ");
        }

        const parsedData = await response.json();
        
        setStatus("success");
        setLoadingStep("הנתונים נטענו בהצלחה!");
        onParsed(parsedData);
      } catch (err: any) {
        console.error("Error processing PDF:", err);
        setStatus("error");
        setErrorMessage(err.message || "נכשל ניתוח קובץ ה-PDF. וודא שמפתח ה-API של Gemini מוגדר כראוי.");
      }
    };

    reader.onerror = () => {
      setStatus("error");
      setErrorMessage("נכשל קריאת קובץ ה-PDF מקומית.");
    };

    reader.readAsDataURL(file);
  };

  return (
    <div className="w-full shrink-0" dir="rtl">
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={status === "loading" ? undefined : triggerFileInput}
        className={`relative p-6 border-2 border-dashed rounded-3xl cursor-pointer transition-all flex flex-col items-center justify-center text-center gap-3 ${
          isDragging
            ? "border-blue-500 bg-blue-50/50"
            : status === "loading"
            ? "border-stone-200 bg-stone-50 cursor-not-allowed"
            : status === "success"
            ? "border-emerald-500 bg-emerald-50/30"
            : status === "error"
            ? "border-red-300 bg-red-50/30 hover:border-red-400"
            : "border-stone-200 hover:border-blue-400 hover:bg-stone-50/50 bg-stone-50/30"
        }`}
      >
        <input
          type="file"
          ref={fileInputRef}
          onChange={handleFileChange}
          accept=".pdf"
          className="hidden"
          disabled={status === "loading"}
        />

        {status === "idle" && (
          <>
            <div className="w-12 h-12 bg-blue-100 text-blue-600 rounded-2xl flex items-center justify-center">
              <Upload className="w-6 h-6" />
            </div>
            <div>
              <p className="text-sm font-black text-stone-900">טען נתוני רכיב מקובץ מפרט (PDF)</p>
              <p className="text-xs text-stone-500 font-medium mt-1">גרור לכאן את קובץ ה-TDS או לחץ לבחירה מהמחשב</p>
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
          <>
            <div className="w-12 h-12 bg-emerald-100 text-emerald-600 rounded-2xl flex items-center justify-center">
              <CheckCircle className="w-6 h-6" />
            </div>
            <div>
              <p className="text-sm font-black text-stone-900">הנתונים פוענחו ומופו בהצלחה!</p>
              <p className="text-xs text-stone-500 font-medium mt-1">
                השדות בטופס מולאו בצורה הגיונית. <span className="font-bold text-stone-700">לחץ "שמור רכיב" בתחתית הטופס לאישור ושמירה.</span>
              </p>
              {fileName && <p className="text-[10px] text-emerald-600 font-bold mt-0.5">{fileName}</p>}
            </div>
          </>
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
