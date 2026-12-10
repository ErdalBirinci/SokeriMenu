import { useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import { useApp } from '../../context/AppContext';

interface FileDropProps {
  accept: string;
  multiple?: boolean;
  onFiles: (files: File[]) => void;
  title: string;
  hint: string;
  labelFile: string;
  labelCamera?: string;
  busy?: boolean;
}

/** Drag-and-drop + file picker + optional camera capture, with keyboard support. */
export function FileDrop({
  accept,
  multiple = true,
  onFiles,
  title,
  hint,
  labelFile,
  labelCamera,
  busy = false,
}: FileDropProps) {
  const { t } = useApp();
  const inputRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  const handleFiles = (list: FileList | null) => {
    if (!list || list.length === 0) return;
    onFiles([...list]);
  };

  const onChange = (event: ChangeEvent<HTMLInputElement>) => {
    handleFiles(event.target.files);
    event.target.value = '';
  };

  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragging(false);
    handleFiles(event.dataTransfer.files);
  };

  return (
    <div
      className={`dropzone${dragging ? ' dropzone-active' : ''}`}
      onDragOver={(event) => {
        event.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={onDrop}
    >
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        multiple={multiple}
        onChange={onChange}
        className="visually-hidden"
        tabIndex={-1}
      />
      {labelCamera ? (
        <input
          ref={cameraRef}
          type="file"
          accept="image/*"
          capture="environment"
          onChange={onChange}
          className="visually-hidden"
          tabIndex={-1}
        />
      ) : null}
      <div className="dropzone-icon" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.6">
          <path d="M4 16.5V19a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-2.5" strokeLinecap="round" />
          <path d="M12 4v10.5M8 8l4-4 4 4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>
      <p className="dropzone-title">{title}</p>
      <p className="dropzone-hint">{hint}</p>
      <div className="dropzone-actions">
        <button type="button" className="btn btn-secondary btn-md" onClick={() => inputRef.current?.click()} disabled={busy}>
          {labelFile}
        </button>
        {labelCamera ? (
          <button
            type="button"
            className="btn btn-ghost btn-md"
            onClick={() => cameraRef.current?.click()}
            disabled={busy}
          >
            {labelCamera}
          </button>
        ) : null}
      </div>
      {busy ? (
        <p className="dropzone-busy" role="status">
          {t('common.loading')}
        </p>
      ) : null}
    </div>
  );
}
