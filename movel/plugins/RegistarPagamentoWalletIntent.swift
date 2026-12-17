// Só iOS: ação do app Atalhos (AppIntent) para registar pagamentos do Apple Wallet em segundo
// plano. Escreve um ficheiro JSON atómico em `Documents/fila-atalho/`, lido depois pelo JS em
// `movel/atalho/filaAtalho.ts` (o Android terá o seu próprio leitor no futuro).
import AppIntents
import Foundation

@available(iOS 16.0, *)
struct RegistarPagamentoWalletIntent: AppIntent {
  static var title: LocalizedStringResource = "Registar pagamento"
  static var description = IntentDescription(
    "Guarda um pagamento do Apple Wallet na fila do Control Fin sem abrir a app."
  )
  static var openAppWhenRun: Bool = false

  @Parameter(
    title: "Valor",
    description: "Valor da compra (ex.: variável Valor da transação do Apple Wallet)."
  )
  var valor: String

  @Parameter(
    title: "Comerciante",
    description: "Nome do estabelecimento (ex.: variável Comerciante da transação)."
  )
  var comerciante: String

  @Parameter(
    title: "Cartão ou conta",
    description: "Nome do cartão no Control Fin (ou variável Cartão ou Passe da transação)."
  )
  var cartao: String

  static var parameterSummary: some ParameterSummary {
    Summary("Registar \(\.$valor) em \(\.$comerciante) com \(\.$cartao)")
  }

  func perform() async throws -> some IntentResult {
    let formatador = DateFormatter()
    formatador.locale = Locale(identifier: "en_US_POSIX")
    formatador.timeZone = TimeZone.current
    formatador.dateFormat = "yyyy-MM-dd'T'HH:mm"

    let payload: [String: String] = [
      "valor": valor,
      "comerciante": comerciante,
      "cartao": cartao,
      "data": formatador.string(from: Date()),
    ]

    let fm = FileManager.default
    guard let docs = fm.urls(for: .documentDirectory, in: .userDomainMask).first else {
      return .result()
    }
    let pasta = docs.appendingPathComponent("fila-atalho", isDirectory: true)
    try fm.createDirectory(at: pasta, withIntermediateDirectories: true)

    let destino = pasta.appendingPathComponent("\(UUID().uuidString).json")
    let dados = try JSONSerialization.data(withJSONObject: payload, options: [])
    try dados.write(to: destino, options: .atomic)

    return .result()
  }
}

@available(iOS 16.0, *)
struct ControlFinShortcuts: AppShortcutsProvider {
  static var appShortcuts: [AppShortcut] {
    AppShortcut(
      intent: RegistarPagamentoWalletIntent(),
      phrases: [
        "Registar pagamento no \(.applicationName)",
        "Registar compra no \(.applicationName)",
      ],
      shortTitle: "Registar pagamento",
      systemImageName: "creditcard.fill"
    )
  }
}
