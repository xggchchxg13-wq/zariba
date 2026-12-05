// شرح اللعبة: نافذة فوق أي شاشة، ومش بتتأثر بتحديثات الترابيزة
import { ANIMALS, DONKEY_PAY, PEDIGREE_BONUS } from './engine.js';

const html = () => `<div class="reveal help" role="dialog" aria-modal="true" aria-label="إزاي تلعب">
  <h2>إزاي تلعب؟</h2>
  <div class="help-body">
    <p><b>الهدف:</b> تلمّ أطقم كاملة، الطقم 4 كروت من نفس الحيوان. اللعب من 3 لـ6، وكل واحد بيبدأ بـ100 فلوس على ورق، ومحدش يشوف ورق غيره.</p>
    <h3>في دورك تختار حاجة من اتنين</h3>
    <p><b>1. تسحب كارت (مزاد):</b> إنت مدير المزاد، والباقيين بيزايدوا بالعشرات. تعدّ "واحد، اتنين، اتباعت" (الكل بيسمع رنة مع واحد ورنتين مع اتنين). بعدها يا تبيع لأعلى مزايد وتاخد فلوسه، يا تدفعله إنت نفس السعر وتاخد الكارت (لو معاك اللي يكفي). محدش زايد؟ الكارت ليك ببلاش.</p>
    <p>مفيش فكة. واللي يكسب ومعهوش اللي يكفي، فلوسه تتكشف والمزاد يتعاد من غيره.</p>
    <p><b>2. تعمل مقايضة:</b> تختار لاعب معاه حيوان من اللي معاك، وتحط ورق مقلوب. طول ما هو لسه ما حطش، تقدر تلغي. هو يا يقبل على طول (ياخد ورقك وإنت تاخد الحيوان)، يا يحط ورق قصادك. ساعتها الدور يرجعلك: تكشفوا، أو تزوّد ورق ويرجعله هو الدور يكشف أو يزوّد. لما تتكشف: الأعلى ياخد الحيوان، وكل واحد ياخد ورق التاني. اتعادلتوا؟ تتعاد مرة، ولو اتعادلتوا تاني الحيوان ليك ببلاش. لو الاتنين معاهم كارتين، المقايضة على الكارتين. والطقم الكامل ما يتقايضش عليه.</p>
    <h3>كروت خاصة</h3>
    <p><b>الحمار:</b> كل ما يطلع، الكل ياخد فلوس: ${DONKEY_PAY.join('، ')}.</p>
    <p><b>السلالة:</b> مزادها بعدد الورق مش بقيمته (حتى الأصفار). بتزوّد ${PEDIGREE_BONUS} على قيمة طقم حيوانها.</p>
    <p><b>الفار:</b> كل واحد بالدور يا يحط عليه ورقة ويعدّي، يا ياخده بكل الورق اللي عليه. اللي يتجمع عنده 4 فيران يخسر أرخص طقم. وفي مقايضة الفار الأعلى بيتخلص منه.</p>
    <h3>الحساب</h3>
    <p>الجيم يخلص لما الكوتشينة تخلص والأطقم العشرة تكمل. مجموع قيم أطقمك × عدد أطقمك، وبعدين تزيد فلوسك (والسلالة اللي من غير طقم ${PEDIGREE_BONUS}).</p>
    <ul class="values">${ANIMALS.map(a => `<li>${a.name} <b>${a.value}</b></li>`).join('')}</ul>
  </div>
  <button class="btn g" data-close>تمام</button>
</div>`;

export function openHelp() {
  if (document.querySelector('.help')) return;
  const back = document.activeElement;
  const veil = document.createElement('div');
  veil.className = 'veil fresh';
  veil.innerHTML = html();
  const close = () => { veil.remove(); removeEventListener('keydown', esc); back?.focus?.(); };
  const esc = e => { if (e.key === 'Escape') close(); };
  veil.addEventListener('click', e => { if (e.target === veil || e.target.closest('[data-close]')) close(); });
  addEventListener('keydown', esc);
  document.body.append(veil);
  veil.querySelector('[data-close]').focus({ preventScroll: true });
}
