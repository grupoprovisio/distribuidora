// Neutral loading shell: no authenticated data or prices are prefetched here.
export default function BuyerLoading(){
  return <main role="status" aria-live="polite" className="min-h-dvh bg-canvas px-4 py-8 sm:px-8">
    <div className="mx-auto max-w-6xl">
      <p className="mb-6 text-sm font-semibold text-forest">Carregando sua área de compras...</p>
      <div aria-hidden className="space-y-4 motion-safe:animate-pulse">
        <div className="h-8 w-56 rounded-lg bg-line"/>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[0,1,2].map(item=><div key={item} className="h-36 rounded-3xl border border-line bg-paper"/>)}
        </div>
      </div>
    </div>
  </main>;
}
