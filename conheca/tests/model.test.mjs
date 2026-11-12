import test from 'node:test';
import assert from 'node:assert/strict';
import {simular,distanciaKm,ratearCentavos,financeiro,validarReserva,reservasIniciais,lerReservas,formatarHoras} from '../model.js';
test('a divisão em camadas fecha e responde às cotas, horas, passageiros e dias',()=>{
 const a=simular(),b=simular({cotas:4}),c=simular({horasAno:240}),d=simular({dias:3}),e=simular({passageiros:2});
 assert.equal(Math.round(a.total*100),Math.round(a.curto*100)+Math.round(a.medio*100)+Math.round(a.longo*100));assert.ok(b.total<a.total);assert.ok(c.medio<a.medio);assert.ok(d.curto>a.curto);assert.equal(e.total,a.total);assert.equal(e.porAssento,a.porAssento*2);
 assert.equal(simular({cotas:1}).total,simular({cotas:1}).privada);
 assert.ok(simular({idaVolta:false}).horas<a.horas);
});
test('distâncias simétricas e parâmetros inválidos rejeitados',()=>{
 assert.equal(distanciaKm('SBCY','SBSI'),distanciaKm('SBSI','SBCY'));assert.throws(()=>simular({origem:'SBCY',destino:'SBCY'}));
 for(const p of [{cotas:0},{horasAno:NaN},{dias:8},{passageiros:7},{cotas:2.5}])assert.throws(()=>simular(p));
 assert.equal(formatarHoras(1.999),'2h 00min');
});
test('centavos preservados mesmo em valores indivisíveis e pesos desiguais',()=>{
 assert.deepEqual(ratearCentavos(100,[1,1,1]),[34,33,33]);assert.deepEqual(ratearCentavos(101,[2,1]),[67,34]);
 for(let t=0;t<1001;t++)assert.equal(ratearCentavos(t,[.4,.35,.25]).reduce((a,b)=>a+b,0),t);
});
test('todos os meses: total de despesas, rateios, pagamentos e saldos conciliam',()=>{
 for(let m=0;m<6;m++){const f=financeiro(m);assert.equal(f.saldos.reduce((s,x)=>s+x.saldo,0),0);assert.equal(f.saldos.reduce((s,x)=>s+x.pago,0),f.total);assert.equal(f.saldos.reduce((s,x)=>s+x.devido,0),f.total);for(const l of f.lancamentos)assert.equal(l.partes.reduce((a,b)=>a+b,0),l.valorCentavos);}
});
test('agenda rejeita passado, data inexistente, indisponibilidade e conflitos',()=>{
 const hoje='2026-11-12',v={origem:'SBCY',destino:'SBSI',data:'2026-11-16',horario:'10:00',passageiros:4};
 assert.equal(validarReserva(v,[],hoje),'');
 for(const p of [{data:hoje},{data:'2026-11-14'},{data:'2026-02-30'},{horario:'25:00'},{passageiros:0},{data:'2027-12-01'}])assert.ok(validarReserva({...v,...p},[],hoje));
 assert.ok(validarReserva(v,[{...v,id:'DEMO-2',status:'SOLICITADO'}],hoje));
 assert.equal(validarReserva(v,[{...v,id:'DEMO-2',status:'CANCELADO'}],hoje),'');
 assert.equal(reservasIniciais(hoje)[0].data,'2026-11-16');
});
test('persistência lida com JSON corrompido, armazenamento bloqueado e conteúdo não confiável',()=>{
 const hoje='2026-11-12';assert.deepEqual(lerReservas({getItem:()=>'{bad'},hoje),reservasIniciais(hoje));
 assert.deepEqual(lerReservas({getItem:()=>{throw Error();}},hoje),reservasIniciais(hoje));
 assert.deepEqual(lerReservas({getItem:()=>JSON.stringify([{...reservasIniciais(hoje)[0],id:'<script>'}])},hoje),reservasIniciais(hoje));
 const orig=reservasIniciais(hoje);assert.deepEqual(lerReservas({getItem:()=>JSON.stringify(orig)},hoje),orig);
});
