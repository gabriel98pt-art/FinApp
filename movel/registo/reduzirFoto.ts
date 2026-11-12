// Escolher uma foto da galeria e reduzi-la para a foto de perfil (P9g). Porte de `reduzirImagem` da
// web (`src/utils/dados/imagem.ts`, que usa canvas e não corre aqui): o mesmo quadrado de
// `LADO_FOTO`, as mesmas qualidades (`QUALIDADES`), o mesmo teto de bytes e a mesma validação final
// (`fotoValida`); só o motor muda (`expo-image-picker` e `expo-image-manipulator`).
//
// No iOS o seletor já devolve o recorte quadrado (`allowsEditing` com `aspect` 1:1); recortar outra
// vez com `recorteQuadrado` garante-o em qualquer plataforma. A origem pode ser HEIC, por isso não
// se usa a lista `TIPOS_ORIGEM` da web: o resultado é sempre um JPEG novo. Só a galeria (sem câmara
// nem microfone, ver `app.config.ts`).
//
// shortcut: os ficheiros temporários do `saveAsync` ficam na cache da app (privada; o sistema
// limpa-a quando precisa de espaço); apagar à mão se a P13 o pedir.
import * as ImagePicker from "expo-image-picker";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import { registrarErro } from "@partilhado/services/erroService";
import {
  comprimirAteCaber,
  FOTO_MAX_BYTES,
  LADO_FOTO,
  ORIGEM_MAX_BYTES,
  QUALIDADES,
  recorteQuadrado,
} from "@partilhado/utils/dados/imagem";
import { fotoValida } from "@partilhado/utils/dados/perfil";

export const MSG_IMAGEM_GRANDE = "A imagem é grande demais (máximo 15 MB).";
export const MSG_IMAGEM_ILEGIVEL = "Não foi possível ler a imagem.";
export const MSG_IMAGEM_PESADA = "Não foi possível reduzir a imagem o suficiente.";

/** Uma recusa com texto já escrito para a pessoa ler (quem chama mostra `message`). */
export class ErroDeFoto extends Error {
  override name = "ErroDeFoto";
}

/** Falha inesperada ao ler ou manipular: vai para `erros_app` só com o TIPO do erro (a mensagem
 *  pode trazer o caminho do ficheiro) e a pessoa vê a frase. */
function falhaAoLer(uid: string, e: unknown): ErroDeFoto {
  void registrarErro(uid, {
    mensagem: `Foto: ler a imagem falhou (${e instanceof Error ? e.name : typeof e})`,
    url: "minha-conta",
    timestamp: Date.now(),
  });
  return new ErroDeFoto(MSG_IMAGEM_ILEGIVEL);
}

/** Abre a galeria, recorta e reduz. Devolve o data URL JPEG pronto a guardar, ou `null` se a pessoa
 *  cancelou (sem aviso). Lança `ErroDeFoto` com a frase para mostrar. */
export async function escolherEReduzirFoto(uid: string): Promise<string | null> {
  let asset: ImagePicker.ImagePickerAsset | undefined;
  try {
    const r = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 1,
    });
    if (r.canceled) return null;
    asset = r.assets[0];
  } catch (e) {
    throw falhaAoLer(uid, e);
  }
  if (!asset) return null;
  if (typeof asset.fileSize === "number" && asset.fileSize > ORIGEM_MAX_BYTES) {
    throw new ErroDeFoto(MSG_IMAGEM_GRANDE);
  }

  let url: string | null;
  try {
    const { sx, sy, lado } = recorteQuadrado(asset.width, asset.height);
    // Inteiros: o recorte nativo não aceita meios pixéis (a web desenha com fração).
    const imagem = await ImageManipulator.manipulate(asset.uri)
      .crop({ originX: Math.floor(sx), originY: Math.floor(sy), width: lado, height: lado })
      .resize({ width: LADO_FOTO, height: LADO_FOTO })
      .renderAsync();
    url = await comprimirAteCaber(
      async (compress) => {
        const r = await imagem.saveAsync({ format: SaveFormat.JPEG, compress, base64: true });
        if (!r.base64) throw new Error("sem base64");
        // Sem quebras de linha, que `fotoValida` não aceita (alguns sistemas partem o base64).
        return `data:image/jpeg;base64,${r.base64.replace(/\s/g, "")}`;
      },
      QUALIDADES,
      FOTO_MAX_BYTES,
    );
  } catch (e) {
    throw falhaAoLer(uid, e);
  }
  if (!url || !fotoValida(url)) throw new ErroDeFoto(MSG_IMAGEM_PESADA);
  return url;
}
