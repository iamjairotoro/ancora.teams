// El lector de PDF (pdf.js), que solo se descarga cuando alguien elige un archivo. Es la misma librería del visor del portal (VisorPdf) y el mismo «worker» de nuestro dominio (public/pdfjs, lo copia scripts/copy-pdfjs-worker.js).
import { ErrorPdf, leerPaginas, MAX_PDF_BYTES, type Pagina } from './leerPdf'

/** Del archivo elegido a sus renglones. Lanza ErrorPdf con el motivo; en ningún caso sube ni crea nada. */
export async function leerArchivo(archivo: File): Promise<Pagina[]> {
  if (archivo.size > MAX_PDF_BYTES) throw new ErrorPdf('grande')
  let bytes: Uint8Array; try { bytes = new Uint8Array(await archivo.arrayBuffer()) } catch { throw new ErrorPdf('danado') }
  const inicio = String.fromCharCode.apply(null, Array.from(bytes.subarray(0, 1024)))
  if (inicio.indexOf('%PDF-') < 0) throw new ErrorPdf(/\.pdf$/i.test(archivo.name) || archivo.type === 'application/pdf' ? 'danado' : 'noPdf')
  let lib: any; try { lib = await import('pdfjs-dist/legacy/build/pdf.mjs'); lib.GlobalWorkerOptions.workerSrc = `/pdfjs/pdf.worker.${lib.version}.min.mjs` } catch { throw new ErrorPdf('lector') }
  return leerPaginas(lib, bytes)
}
