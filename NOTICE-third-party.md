# Чужі твори в radio-log

Тут названо чужу працю, що лежить у цьому сховищі: хто її створив, звідки взято й на яких умовах. Вона лишається за своїми авторами. Усе інше — авторська робота AHAPXICT під [ВОЛЬНОСТЯМИ](LICENSE).

*Third-party works kept in this repository, with their authors, sources and terms. Everything else is the original work of AHAPXICT.*

## ft8js 0.0.3

- **Файл:** [`src/lib/ft8/wasm-assets.ts`](src/lib/ft8/wasm-assets.ts) містить готові модулі `decode.wasm` та `encode.wasm` із цього пакета; їх вкладає [скрипт](scripts/generate-ft8-wasm-assets.mjs).
- **Джерело:** <https://github.com/e04/ft8js>, автор `e04`.
- **Умови:** MIT, за описом пакета в npm. Окремого файла з умовами й рядка прав автор не подав.

## ft8_lib

- Це основа ft8js: <https://github.com/kgoba/ft8_lib>.
- **Права:** Copyright (c) 2018 Kārlis Goba. **Умови:** MIT.

Решту бібліотек перелічено в [`package.json`](package.json); кожна зберігає власні умови.

## Текст дозволу MIT

Стосується творів, позначених вище як MIT, разом із названими там рядками прав.

```text
Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```
