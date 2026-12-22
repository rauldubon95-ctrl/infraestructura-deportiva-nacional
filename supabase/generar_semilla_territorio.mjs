// Genera 0004_territorio.sql a partir de lib/censos.ts (fuente única del catálogo).
// Uso: node supabase/generar_semilla_territorio.mjs
import fs from 'node:fs';
const aqui = new URL('.', import.meta.url);
const fuente = fs.readFileSync(new URL('../lib/censos.ts', aqui), 'utf8');
const datos = JSON.parse(fuente.slice(fuente.indexOf('= {', fuente.indexOf('const CENSOS_2024')) + 2, fuente.lastIndexOf('}') + 1));
const slug = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-');
const q = (s) => `'${s.replace(/'/g, "''")}'`;
const dep = [], mun = [], dis = [];
for (const [d, { poblacion, municipios }] of Object.entries(datos)) {
  dep.push(`(${q(slug(d))}, ${q(d)}, ${poblacion}, 'Censo 2024 (BCR), cifra departamental heredada del prototipo')`);
  for (const [m, { distritos }] of Object.entries(municipios)) {
    mun.push(`(${q(slug(m))}, ${q(slug(d))}, ${q(m)})`);
    for (const x of distritos) dis.push(`(${q(`${slug(m)}.${slug(x)}`)}, ${q(slug(m))}, ${q(x)})`);
  }
}
fs.writeFileSync(new URL('migrations/0004_territorio.sql', aqui), `-- 0004 · ${dep.length} departamentos, ${mun.length} municipios, ${dis.length} distritos
-- GENERADO por supabase/generar_semilla_territorio.mjs. No editar a mano.
-- Faltan, a propósito: límites (geom), código oficial y población por distrito. Requieren fuente oficial.
insert into public.departamentos (codigo, nombre, poblacion, poblacion_fuente) values
${dep.join(',\n')};
insert into public.municipios (codigo, departamento, nombre) values
${mun.join(',\n')};
insert into public.distritos (codigo, municipio, nombre) values
${dis.join(',\n')};
`);
console.log({ departamentos: dep.length, municipios: mun.length, distritos: dis.length });
