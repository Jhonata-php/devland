---
name: devland-ios
description: Cria e compila apps de iPhone dentro do DevLand (Linux, sem Mac) e entrega o arquivo .ipa para a pessoa instalar. Use quando a pessoa pedir para "gerar o app", "compilar para iPhone", "fazer um app iOS", "me manda o ipa" ou quiser testar no celular um app Swift/SwiftUI.
---

# Apps de iPhone no DevLand

Você compila aqui mesmo com o `devland-ios.sh`, que fica nesta pasta da skill (use o caminho completo).

```bash
sh "<pasta desta skill>/devland-ios.sh" status        # o que já está instalado e quanto há de disco
sh "<pasta desta skill>/devland-ios.sh" setup         # primeira vez: baixa Swift e xtool (cerca de 1 GB)
sh "<pasta desta skill>/devland-ios.sh" new MeuApp    # projeto novo em SwiftUI
sh "<pasta desta skill>/devland-ios.sh" build [pasta] # gera xtool/<Nome>.ipa
```

## Passo a passo

1. Rode `status`. Faltando algo, rode `setup` sozinho. Se ele pedir o Xcode (`.xip`), só a pessoa pode baixar (usa o
   login da Apple dela): explique onde baixar e onde colocar, e pare.
2. Crie ou edite o app e rode `build`. Corrija os erros de compilação até gerar o `.ipa`.
3. **Entregue o arquivo** citando o caminho completo num link na sua resposta final, por exemplo
   `[MeuApp.ipa](/workspace/MeuApp/xtool/MeuApp.ipa)`. Ele aparece como anexo em **Entregas** no DevLand (até 100 MB).

## Limites (diga à pessoa quando pesarem)

- **O `.ipa` sai sem assinatura.** A pessoa instala assinando no próprio iPhone com o Apple ID dela (por exemplo, pelo
  SideStore). Não peça, não guarde e não use senha, chave de API ou certificado da Apple.
- **Sem simulador nem prévia da tela do app:** isso só existe no Mac. Não finja que viu o app rodando.
- **Só Swift Package com `xtool.yml`.** Projeto `.xcodeproj` ainda não compila aqui; antes de converter um projeto
  existente, pergunte.
- Não apague arquivos da pessoa para liberar disco.
