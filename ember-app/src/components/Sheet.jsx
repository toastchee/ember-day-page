export default function Sheet({ onClose, children, padBottom = 24 }) {
  return (
    <>
      <div className="scrim" onClick={onClose} />
      <div className="sheet" style={{ paddingBottom: padBottom }}>
        <div className="sheet-grabber" />
        {children}
      </div>
    </>
  );
}
