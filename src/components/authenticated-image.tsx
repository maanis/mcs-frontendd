import { useEffect, useState } from "react";
import { ImageIcon } from "lucide-react";

import { Dialog, DialogContent, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { apiFetchBlob } from "@/lib/api/client";
import { cn } from "@/lib/utils";

type AuthenticatedImageProps = {
  filePath: string;
  alt: string;
  className?: string;
};

function uploadRoute(filePath: string): string {
  const segments = filePath.split("/");
  if (segments.some((segment) => !segment || segment === "." || segment === "..")) {
    throw new Error("Invalid upload file path");
  }
  return `/uploads/${segments.map(encodeURIComponent).join("/")}`;
}

export function AuthenticatedImage({ filePath, alt, className }: AuthenticatedImageProps) {
  const [src, setSrc] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    let objectUrl: string | null = null;

    setSrc(null);
    setFailed(false);
    try {
      void apiFetchBlob(uploadRoute(filePath))
        .then((blob) => {
          if (!active) return;
          objectUrl = URL.createObjectURL(blob);
          setSrc(objectUrl);
        })
        .catch(() => {
          if (active) setFailed(true);
        });
    } catch {
      setFailed(true);
    }

    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [filePath]);

  return (
    <Dialog>
      <DialogTrigger asChild>
        <button
          type="button"
          disabled={!src}
          aria-label={failed ? `Image unavailable: ${alt}` : `View full-size image: ${alt}`}
          aria-busy={!src && !failed}
          className={cn(
            "grid place-items-center bg-muted text-muted-foreground disabled:cursor-wait",
            src && "cursor-zoom-in",
            className,
          )}
        >
          {src ? (
            <img src={src} alt={alt} className="h-full w-full rounded-[inherit] object-cover" />
          ) : (
            <ImageIcon className="size-4" aria-hidden="true" />
          )}
        </button>
      </DialogTrigger>
      <DialogContent className="h-[90vh] w-[calc(100vw-2rem)] max-w-6xl border-0 bg-black/95 p-8 text-white sm:rounded-xl">
        <DialogTitle className="sr-only">{alt}</DialogTitle>
        {src && (
          <img
            src={src}
            alt={alt}
            className="mx-auto max-h-[calc(90vh-4rem)] max-w-full object-contain"
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
