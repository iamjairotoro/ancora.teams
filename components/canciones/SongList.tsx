/* ════════════════════════════════════════════════════════════════════════
   SongList.tsx — Canciones (lista)
   ORIGEN: docs/mockup-canciones-lista.html. Este archivo ES el diseño.

   Sin carátulas: en una lista no ayudan a encontrar nada y compiten con el
   texto. La carátula aparece en el detalle.
   ════════════════════════════════════════════════════════════════════════ */
'use client';

import { Heart, MoreHorizontal, Plus, Search } from 'lucide-react';
import { useTelefonoYa } from '@/lib/useTelefonoYa';
import lista from '../servicio-movil/lista.module.css';      // el «+» redondo de Servicios y Personas
import CampoBusqueda from '../campos/CampoBusqueda';
import { TEXTOS_CANCIONES_ADMIN } from '@/lib/textos/cancionesAdmin';
import { TEXTOS_NUEVA } from '@/lib/nuevaCancion';

export type SongFilter = 'all' | 'favorites' | 'withChords' | 'withoutChords' | 'playedThisMonth';

export type SongRow = {
  id: string;
  title: string;
  artist: string;
  key: string;                 // "A", "Dm"
  bpm: number;
  lastPlayedLabel: string | null;  // "5 jul" · null = nunca
  isFavorite: boolean;
  draft?: boolean;             // borrador (publicada = false, migración 056): lleva la etiqueta «Borrador»
};

export type SongListProps = {
  songs: SongRow[];
  totalCount: number;
  query: string;
  onQuery: (q: string) => void;
  filter: SongFilter;
  onFilter: (f: SongFilter) => void;
  sortLabel: string;
  onSort: () => void;
  onOpen: (id: string) => void;
  onToggleFavorite: (id: string) => void;
  onMenu: (id: string) => void;
  onAdd: () => void;
  cargando?: boolean;          // los datos de /admin siguen llegando: en teléfono, filas en gris en lugar de «Sin resultados» y «0 en el repertorio»
};

const FILTERS: { id: SongFilter; label: string }[] = [
  { id: 'all', label: 'Todas' },
  { id: 'favorites', label: 'Favoritas' },
  { id: 'withChords', label: 'Con acordes' },
  { id: 'withoutChords', label: 'Sin acordes' },
  { id: 'playedThisMonth', label: 'Tocadas este mes' },
];

export function SongList(p: SongListProps) {
  const telefono = useTelefonoYa();   // teléfono: sin chips de filtro (queda el buscador); el escritorio y la tablet los conservan
  const esperando = telefono && !!p.cargando && p.songs.length === 0;   // solo teléfono: el escritorio sigue como siempre
  return (
    <>
      <header className="anc-hero">
        <h1>Canciones</h1>
        <span className="anc-fact__v" style={{ color: 'var(--anc-ink-3)' }}>
          {esperando ? <span className="anc-skel anc-songEsq__cuenta" aria-hidden="true" /> : <>{p.totalCount} en el repertorio</>}
        </span>
        <div className="anc-hero__acts">
          {telefono
            ? <button type="button" className={lista.mas} onClick={p.onAdd} aria-label="Agregar canción"><Plus size={22} aria-hidden="true" /></button>
            : <button className="anc-btn anc-btn--accent" onClick={p.onAdd}>+ Agregar canción</button>}
        </div>
      </header>

      <div className="anc-songTools">
        {telefono ? (
          <CampoBusqueda valor={p.query} onCambio={p.onQuery} placeholder="Buscar por título, artista o letra" etiqueta="Buscar por título, artista o letra" />
        ) : (
          <label className="anc-search">
            <Search size={14} />
            <input
              value={p.query}
              onChange={(e) => p.onQuery(e.target.value)}
              placeholder="Buscar por título, artista o letra"
            />
          </label>
        )}
        <button className="anc-btn anc-btn--quiet" onClick={p.onSort}>Ordenar: {p.sortLabel}</button>
      </div>

      {!telefono && (
        <div className="anc-chipRow">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              className="anc-chip"
              aria-pressed={p.filter === f.id}
              onClick={() => p.onFilter(f.id)}
            >
              {f.label}
            </button>
          ))}
        </div>
      )}

      <div className="anc-panel" style={{ padding: 6 }}>
        <div className="anc-songHead">
          <span style={{ flex: 1 }}>Título</span>
          <span className="anc-hLast" style={{ flex: '0 0 132px' }} />
          <span style={{ flex: '0 0 34px', textAlign: 'center' }}>Tono</span>
          <span className="anc-hBpm" style={{ flex: '0 0 62px', textAlign: 'right' }}>BPM</span>
          <span style={{ flex: '0 0 26px' }} />
          <span style={{ flex: '0 0 24px' }} />
        </div>

        {esperando ? (
          <>
            <p className="sr-only" role="status">{TEXTOS_CANCIONES_ADMIN.cargandoLista}</p>
            {[0, 1, 2, 3].map(i => (
              <div key={i} className="anc-songRow anc-songRow--esq" data-esqueleto="lista" aria-hidden="true">
                <span className="anc-b"><span className="anc-skel anc-songEsq__titulo" /><span className="anc-skel anc-songEsq__artista" /></span>
                <span className="anc-skel anc-songEsq__tono" />
              </div>
            ))}
          </>
        ) : p.songs.length === 0 ? (
          <p className="anc-empty">
            <b>{TEXTOS_CANCIONES_ADMIN.sinResultadosTitulo}</b>
            {telefono ? TEXTOS_CANCIONES_ADMIN.sinResultadosAyudaTelefono : 'Prueba con otro término o cambia el filtro.'}
          </p>
        ) : (
          p.songs.map((s) => (
            <div key={s.id} className="anc-songRow" onClick={() => p.onOpen(s.id)}>
              <span className="anc-b">
                <span className="anc-songTitle">{s.title}{s.draft && <span className="anc-songDraft" style={{marginLeft:8,padding:'1px 8px',borderRadius:999,background:'var(--anc-sunk)',color:'var(--anc-ink-2)',fontSize:11,fontWeight:700,whiteSpace:'nowrap'}}>{TEXTOS_NUEVA.borrador}</span>}</span>
                <span className="anc-songArtist">{s.artist}</span>
              </span>

              <span className={`anc-lastPlayed${s.lastPlayedLabel ? '' : ' anc-lastPlayed--never'}`}>
                {s.lastPlayedLabel ? `Tocada el ${s.lastPlayedLabel}` : 'Nunca tocada'}
              </span>

              <span className="anc-songKey">{s.key}</span>
              <span className="anc-songBpm">{s.bpm}<small> bpm</small></span>

              <button
                className="anc-fav"
                aria-pressed={s.isFavorite}
                aria-label={s.isFavorite ? 'Quitar de favoritas' : 'Marcar favorita'}
                onClick={(e) => { e.stopPropagation(); p.onToggleFavorite(s.id); }}
              >
                <Heart size={15} />
              </button>

              <button
                className="anc-rowMore"
                aria-label={`Acciones para ${s.title}`}
                onClick={(e) => { e.stopPropagation(); p.onMenu(s.id); }}
              >
                <MoreHorizontal size={13} />
              </button>
            </div>
          ))
        )}
      </div>
    </>
  );
}
