# Pierro 1.0

Sintetizador analógico virtual polifônico que toca no navegador, inspirado nos polifônicos dos anos 80. Não precisa instalar nada: abra a página e toque.

## Como tocar

- **Teclado na tela:** clique ou toque nas teclas. Quanto mais embaixo na tecla, mais forte a nota.
- **Teclado do computador:** as fileiras Z–M e Q–U tocam duas oitavas; `-` e `=` mudam a oitava.
- **Teclado MIDI:** conecte por USB e clique em **MIDI** (Chrome ou Edge). Dá para ligar knobs físicos a qualquer parâmetro com **MIDI learn**.
- **Knobs:** arraste, use a roda do mouse ou as setas. Shift ajusta fino; duplo clique volta ao padrão.
- **Atalhos:** Ctrl+Z desfaz, Ctrl+Shift+Z refaz, Esc solta todas as notas.

O som liga na primeira tecla tocada (os navegadores exigem um clique antes de tocar áudio).

## O que ele tem

| Bloco | Recursos |
| --- | --- |
| Vozes | 8 vozes, poly ou mono, unison com detune e abertura estéreo, prioridade de nota (última, grave, aguda), pitch bend ajustável |
| Osciladores | 4 por voz: serra, pulso com PWM, triângulo e seno, sem aliasing (PolyBLEP); oitava 32′ a 2′, semitom, ajuste fino; hard sync e FM a partir do Osc 1 |
| Mixer | nível por oscilador, sub-oscilador (−1 ou −2 oitavas), ruído branco ou rosa, saturação |
| Filtro | 5 modelos não lineares de atraso zero: Ladder 24 dB, SVF 12 dB, Diodo 18 dB, Sallen-Key 12 dB e Formante; passa-baixa, passa-alta e passa-banda; auto-oscilação, keytracking, envelope positivo ou negativo |
| Envelopes | 4 ADSR com curvas exponenciais de capacitor, sensibilidade à velocidade e modo loop |
| Amplificador | envelope ou gate (som de órgão), vozes espalhadas no estéreo |
| LFOs | 3, com triângulo, serra para cima e para baixo, quadrada e sample & hold; sincronia com BPM, entrada gradual, reinício na nota |
| Modulação | ligações fixas (vibrato, roda de modulação, PWM) e matriz de 8 ligações com 14 origens e 23 destinos, incluindo o pad XY |
| Vintage | um knob que dosa deriva de afinação, diferenças entre vozes, fase livre e saturação |
| Efeitos | distorção, bitcrusher, phaser, flanger, chorus BBD (I, II, I+II), delay analógico com sync e pingue-pongue, reverb (mola, placa, sala), equalizador, compressor e limitador |
| Ritmo | arpejador (sobe, desce, sobe e desce, aleatório, até 4 oitavas), sequenciador de 16 passos com acento e slide, swing, gravador de frases em loop com sobreposição |
| Monitor | osciloscópio, espectro, desenho do envelope e curva do filtro |
| Presets | 32 de fábrica, salvar no navegador, exportar e importar arquivo, compartilhar por link, Init, aleatório, desfazer e refazer |
| Saída | gravação em WAV, medidor de nível, interface em português e inglês, funciona offline depois da primeira visita |

## Como funciona por dentro

| Arquivo | Papel |
| --- | --- |
| `synth-worklet.js` | todo o som: vozes, osciladores, filtros, envelopes, LFOs, efeitos, arpejador, sequenciador e looper. Roda num AudioWorklet, separado da interface |
| `params.js` | lista de parâmetros (faixas e padrões) e os 32 presets de fábrica |
| `app.js` | painel, knobs, teclado, MIDI, presets, gravação e visualizações |
| `i18n.js` | textos em português e inglês |
| `style.css` | aparência do painel |
| `sw.js`, `manifest.webmanifest` | modo offline e instalação como aplicativo |

Não há etapa de compilação nem dependências: são arquivos estáticos.

## Rodar no seu computador

O AudioWorklet só funciona por `http://`, não abrindo o arquivo direto. Na pasta do projeto:

```bash
python3 -m http.server 8000
```

Depois abra http://localhost:8000.

## Licença

MIT. Veja [LICENSE](LICENSE).
