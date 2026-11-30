import { ImageResponse } from "next/og";

// The preview shown when a YuSure link is shared (M7): the mark and the question, on Carbone.
export const alt = "YuSure? — Il tuo sito è in buona salute?";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: "0 96px",
          background: "#111214",
          color: "#e8e8e6",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", fontSize: 96, fontWeight: 800, letterSpacing: -2 }}>
          YuSure<span style={{ color: "#9d8ff0" }}>?</span>
        </div>
        <div style={{ display: "flex", marginTop: 24, fontSize: 48, color: "#a8aaae" }}>Il tuo sito è in buona salute?</div>
        <div style={{ display: "flex", marginTop: 48, fontSize: 30, color: "#8f9297" }}>
          Sicurezza · Velocità · Visibilità su Google · Accessibilità
        </div>
      </div>
    ),
    size,
  );
}
