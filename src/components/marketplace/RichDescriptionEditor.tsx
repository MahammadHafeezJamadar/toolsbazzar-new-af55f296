import { useEffect, useRef, useState } from "react";
import { Bold, Heading2, ImagePlus, Italic, Link2, List, ListOrdered, Quote, Underline } from "lucide-react";
import { Button } from "@/components/ui/button";
import { sanitizeProductDescription, uploadMarketplaceImage } from "@/lib/marketplace";
import { toast } from "sonner";

type RichDescriptionEditorProps = {
  value: string;
  onChange: (value: string) => void;
};

const RichDescriptionEditor = ({ value, onChange }: RichDescriptionEditorProps) => {
  const editorRef = useRef<HTMLDivElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const [uploadingImage, setUploadingImage] = useState(false);

  useEffect(() => {
    const editor = editorRef.current;
    if (!editor) return;
    const cleanedValue = sanitizeProductDescription(value);
    if (editor.innerHTML !== cleanedValue) editor.innerHTML = cleanedValue;
  }, [value]);

  const runCommand = (command: string, commandValue?: string) => {
    editorRef.current?.focus();
    document.execCommand(command, false, commandValue);
    if (editorRef.current) onChange(editorRef.current.innerHTML);
  };

  const insertLink = () => {
    const rawUrl = window.prompt("Enter a web or email link");
    if (!rawUrl) return;
    let url: URL;
    try {
      url = new URL(rawUrl.trim());
    } catch {
      toast.error("Enter a complete link beginning with https:// or mailto:");
      return;
    }
    if (!["https:", "http:", "mailto:"].includes(url.protocol)) {
      toast.error("Only web and email links are allowed");
      return;
    }
    runCommand("createLink", url.toString());
    editorRef.current?.querySelectorAll<HTMLAnchorElement>("a").forEach((anchor) => {
      if (anchor.href === url.toString()) {
        anchor.target = "_blank";
        anchor.rel = "noopener noreferrer";
      }
    });
    if (editorRef.current) onChange(editorRef.current.innerHTML);
  };

  const insertImage = async (file: File | undefined) => {
    if (!file) return;
    setUploadingImage(true);
    try {
      const { path, signedUrl } = await uploadMarketplaceImage(file);
      editorRef.current?.focus();
      const markup = `<img src="${signedUrl}" data-marketplace-image="${path}" alt="Product detail image">`;
      document.execCommand("insertHTML", false, markup);
      if (editorRef.current) onChange(editorRef.current.innerHTML);
      toast.success("Image added to the description");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Image upload failed");
    } finally {
      setUploadingImage(false);
      if (imageInputRef.current) imageInputRef.current.value = "";
    }
  };

  const toolbar = [
    { label: "Bold", icon: Bold, action: () => runCommand("bold") },
    { label: "Italic", icon: Italic, action: () => runCommand("italic") },
    { label: "Underline", icon: Underline, action: () => runCommand("underline") },
    { label: "Heading", icon: Heading2, action: () => runCommand("formatBlock", "h2") },
    { label: "Bulleted list", icon: List, action: () => runCommand("insertUnorderedList") },
    { label: "Numbered list", icon: ListOrdered, action: () => runCommand("insertOrderedList") },
    { label: "Quote", icon: Quote, action: () => runCommand("formatBlock", "blockquote") },
  ];

  return (
    <div className="space-y-3">
      <div className="grid gap-3 xl:grid-cols-2">
        <section className="overflow-hidden rounded-md border border-border bg-background">
          <div className="flex flex-wrap items-center gap-1 border-b border-border p-2" aria-label="Description formatting">
            {toolbar.map(({ label, icon: Icon, action }) => (
              <Button key={label} type="button" variant="ghost" size="icon" title={label} aria-label={label} onMouseDown={(event) => event.preventDefault()} onClick={action} className="h-8 w-8">
                <Icon className="h-4 w-4" />
              </Button>
            ))}
            <Button type="button" variant="ghost" size="icon" title="Add link" aria-label="Add link" onMouseDown={(event) => event.preventDefault()} onClick={insertLink} className="h-8 w-8">
              <Link2 className="h-4 w-4" />
            </Button>
            <Button type="button" variant="ghost" size="icon" title="Upload image" aria-label="Upload image" disabled={uploadingImage} onClick={() => imageInputRef.current?.click()} className="h-8 w-8">
              <ImagePlus className="h-4 w-4" />
            </Button>
            <input ref={imageInputRef} type="file" accept="image/jpeg,image/png,image/webp,image/gif" className="hidden" onChange={(event) => { void insertImage(event.target.files?.[0]); }} />
          </div>
          <div
            ref={editorRef}
            contentEditable
            suppressContentEditableWarning
            role="textbox"
            aria-label="Product description editor"
            aria-multiline="true"
            className="min-h-64 max-h-[34rem] overflow-y-auto p-4 text-sm outline-none [&_a]:text-accent [&_blockquote]:border-l-2 [&_blockquote]:border-accent [&_blockquote]:pl-3 [&_h2]:my-3 [&_img]:my-3 [&_img]:max-h-72 [&_img]:rounded-md [&_img]:object-contain [&_li]:ml-5 [&_ol]:list-decimal [&_p]:my-2 [&_ul]:list-disc"
            onInput={(event) => onChange((event.currentTarget as HTMLDivElement).innerHTML)}
          />
        </section>

        <section className="min-h-64 rounded-md border border-border bg-card p-4">
          <div className="mb-3 flex items-center justify-between border-b border-border pb-3">
            <h3 className="text-sm font-semibold">Live preview</h3>
            <span className="text-xs text-muted-foreground">Customer view</span>
          </div>
          <div
            className="prose prose-invert max-w-none text-sm [&_a]:text-accent [&_blockquote]:border-l-2 [&_blockquote]:border-accent [&_blockquote]:pl-3 [&_h2]:text-lg [&_img]:my-3 [&_img]:max-h-72 [&_img]:rounded-md [&_img]:object-contain [&_li]:ml-5 [&_ol]:list-decimal [&_ul]:list-disc"
            dangerouslySetInnerHTML={{ __html: sanitizeProductDescription(value) }}
          />
        </section>
      </div>
    </div>
  );
};

export default RichDescriptionEditor;