/**
 * Zitate für den Startbildschirm. Nur Sätze mit geprüfter Quelle oder aus klassischen,
 * frei zugänglichen Texten, dazu bekannte Rechtsgrundsätze. Schreibweise behutsam
 * modernisiert (z. B. „Waage“ statt „Wage“).
 */
export interface Quote {
  text: string
  /** Übersetzung bei lateinischen oder englischen Zitaten */
  de?: string
  who: string
  where?: string
}

export const QUOTES: Quote[] = [
  { text: 'Das Ziel des Rechts ist der Friede, das Mittel dazu der Kampf.', who: 'Rudolf von Jhering', where: 'Der Kampf ums Recht, 1872' },
  { text: 'Das Schwert ohne die Waage ist die nackte Gewalt, die Waage ohne das Schwert die Ohnmacht des Rechts.', who: 'Rudolf von Jhering', where: 'Der Kampf ums Recht, 1872' },
  { text: 'Drei berichtigende Worte des Gesetzgebers, und ganze Bibliotheken werden zu Makulatur.', who: 'Julius von Kirchmann', where: 'Die Wertlosigkeit der Jurisprudenz als Wissenschaft, 1848' },
  { text: 'Es erben sich Gesetz’ und Rechte wie eine ew’ge Krankheit fort.', who: 'Johann Wolfgang von Goethe', where: 'Faust I, Mephisto zum Studenten' },
  { text: 'Grau, teurer Freund, ist alle Theorie, und grün des Lebens goldner Baum.', who: 'Johann Wolfgang von Goethe', where: 'Faust I, Mephisto zum Studenten' },
  { text: 'Iustitia est constans et perpetua voluntas ius suum cuique tribuendi.', de: 'Gerechtigkeit ist der feste und dauernde Wille, jedem sein Recht zuzuteilen.', who: 'Ulpian', where: 'Digesten 1,1,10' },
  { text: 'Summum ius, summa iniuria.', de: 'Das höchste Recht ist das höchste Unrecht.', who: 'Cicero', where: 'De officiis I,33' },
  { text: 'Non vitae, sed scholae discimus.', de: 'Nicht für das Leben, für die Schule lernen wir. Seneca meinte das als Kritik.', who: 'Seneca', where: 'Briefe an Lucilius 106' },
  { text: 'Die Würde des Menschen ist unantastbar.', who: 'Grundgesetz', where: 'Art. 1 Abs. 1 GG' },
  { text: 'Das Recht ist der Inbegriff der Bedingungen, unter denen die Willkür des einen mit der Willkür des andern nach einem allgemeinen Gesetze der Freiheit zusammen vereinigt werden kann.', who: 'Immanuel Kant', where: 'Metaphysik der Sitten, 1797' },
  { text: 'Fight for the things that you care about, but do it in a way that will lead others to join you.', de: 'Kämpfe für das, was dir wichtig ist, aber so, dass andere sich dir anschließen.', who: 'Ruth Bader Ginsburg', where: 'Rede in Harvard, 2015' },
  { text: 'Pacta sunt servanda.', de: 'Verträge sind einzuhalten.', who: 'Rechtsgrundsatz' },
  { text: 'Audiatur et altera pars.', de: 'Man höre auch die andere Seite.', who: 'Rechtsgrundsatz' },
  { text: 'In dubio pro reo.', de: 'Im Zweifel für den Angeklagten.', who: 'Rechtsgrundsatz' },
  { text: 'Da mihi factum, dabo tibi ius.', de: 'Gib mir den Sachverhalt, ich gebe dir das Recht.', who: 'Rechtsgrundsatz' },
  { text: 'Ein Blick ins Gesetz erleichtert die Rechtsfindung.', who: 'Juristenweisheit' },
]

/** Zufälliges Zitat, nie zweimal hintereinander dasselbe. Einmal pro Start gewählt, damit
 *  Startbildschirm und Karte „Spruch des Tages“ denselben Spruch zeigen. */
let chosen: Quote | null = null
export function pickQuote(): Quote {
  if (chosen) return chosen
  let last = -1
  try {
    last = Number(localStorage.getItem('jt.lastQuote') ?? -1)
  } catch {}
  let i = Math.floor(Math.random() * QUOTES.length)
  if (i === last) i = (i + 1) % QUOTES.length
  try {
    localStorage.setItem('jt.lastQuote', String(i))
  } catch {}
  chosen = QUOTES[i]
  return chosen
}
