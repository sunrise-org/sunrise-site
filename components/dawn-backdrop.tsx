// Original scenery is painted offline; only the small cat canvas changes each frame.
export function DawnBackdrop() {
  return (
    <div className="dawn" aria-hidden>
      {(["sky","sun","terrain"] as const).map(layer=><picture className={`dawn-${layer}`} key={layer}>
        <source media="(max-width: 48rem)" srcSet={`/art/dawn-${layer}-phone.webp`} />
        <img src={`/art/dawn-${layer}-desktop.webp`} alt="" width="1152" height="648" decoding="async" />
      </picture>)}
      <div className="dawn-cats">
        <img src="/art/dawn-cats.webp" alt="" width="100" height="40" />
        <canvas data-dawn-cats width="100" height="40" />
      </div>
      <picture className="dawn-grass">
        <source media="(max-width: 48rem)" srcSet="/art/dawn-grass-phone.webp" />
        <img src="/art/dawn-grass-desktop.webp" alt="" width="1152" height="648" decoding="async" />
      </picture>
      <div className="dawn-shade" />
    </div>
  );
}
