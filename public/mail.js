// Impressum-Seite: die E-Mail-Adresse erst auf Klick zeigen (wie im Info-Fenster der App, gegen Adressen-Sammler)
document.getElementById("info-mail-zeigen")?.addEventListener("click", () => {
  const teile = ["ed.sb-rhe", "neyet.f"].map((t) => [...t].reverse().join(""));
  const adresse = `${teile[1]}${String.fromCharCode(64)}${teile[0]}`;
  const link = document.createElement("a");
  link.href = `mailto:${adresse}`;
  link.textContent = adresse;
  document.getElementById("info-mail").replaceChildren(link);
});
