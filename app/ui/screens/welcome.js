import {button} from '../components/base.js';

// First visit stays useful even before there is any study history.
export function welcome(hello,icon) {
  return `<header class="home-hello"><p>${hello}</p><h1>Prends un instant,<br>il est pour toi.</h1></header>
    <section class="welcome">
      <div class="sky"><img src="ui/lantern.svg" alt=""></div>
      <h2>Allume ta lanterne</h2>
      <p>Choisis un texte et ton rythme. Chaque séance te rapproche de ton objectif du jour.</p>
      ${button('Apprendre et réviser '+icon('arrow'),'nav','block start','data-view="programs"')}
    </section>
    ${button(icon('book')+' Lire le Coran','read-quran','block secondary mix-link')}`;
}
