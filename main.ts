import { App, Modal, Plugin, PluginSettingTab, Setting, TFile, WorkspaceLeaf, ItemView, Menu, setIcon, getAllTags, getLanguage } from 'obsidian';
import type { SettingControl, SettingDefinitionControl, SettingDefinitionGroup } from 'obsidian';
import { moment } from 'obsidian';

// Obsidian adds its DOM helpers to each window, also to popout windows, but its types declare
// them only as globals of the main window. This lets the view use the helpers of its own window.
declare global {
	interface Window {
		createFragment(callback?: (el: DocumentFragment) => void): DocumentFragment;
	}
}

interface RecentNotesSettings {
	maxNotesToShow: number;
	showMarkdownFiles: boolean;
	showImageFiles: boolean;
	showPDFFiles: boolean;
	showAudioFiles: boolean;
	showVideoFiles: boolean;
	showCanvasFiles: boolean;
	showCSVFiles: boolean;
	showBaseFiles: boolean;
	additionalExtensions: string[];
	excludedFolders: string[];
	excludedFiles: string[];
	excludedTags: string[];
	previewLines: number;
	showTime: boolean;
	showFolderName: boolean;
	boldTitles: boolean;
	pinnedNotes: string[];
	dateFormat: string;
	propertyModified: string;
	sortBy: 'modified' | 'created';
	density: string;
	openInNewTab: string;
	showThumbnail: boolean;
	thumbnailProperty: string;
	thumbnailPosition: 'left' | 'right';
	pageStepSize: number;
}

const DEFAULT_SETTINGS: RecentNotesSettings = {
	maxNotesToShow: 100,
	showMarkdownFiles: true,
	showImageFiles: true,
	showPDFFiles: true,
	showAudioFiles: true,
	showVideoFiles: true,
	showCanvasFiles: true,
	showCSVFiles: true,
	showBaseFiles: true,
	additionalExtensions: [],
	excludedFolders: [],
	excludedFiles: [],
	excludedTags: [],
	previewLines: 1,
	showTime: true,
	showFolderName: false,
	boldTitles: true,
	pinnedNotes: [],
	dateFormat: 'DD/MM/YYYY',
	propertyModified: '',
	sortBy: 'modified',
	density: 'comfortable',
	openInNewTab: 'new',
	showThumbnail: true,
	thumbnailProperty: 'image',
	thumbnailPosition: 'right',
	pageStepSize: 10
}

// Insert localization translations
const LOCALES: Record<string, Record<string, string>> = {
	en: {
		recentNotes: "Recent notes",
		pinned: "Pinned",
		deleteFile: "Delete file",
		areYouSureDelete: 'Are you sure you want to delete "{filename}"?',
		delete: "Delete",
		cancel: "Cancel",
		open: "Open",
		openInNewTab: "Open in new tab",
		moveToPrevious: "Move to previous note",
		moveToNext: "Move to next note",
		moveToPreviousPage: "Move to previous page",
		moveToNextPage: "Move to next page",
		moveToStart: "Move to start",
		
		today: "Today",
		yesterday: "Yesterday",
		previous7days: "Previous 7 days",
		previous30days: "Previous 30 days",
		daysago: "days ago",
		density: "Density",
		comfortable: "Comfortable",
		compact: "Compact",
		densityDesc: "Choose between comfortable (default) or compact display",
		showThumbnail: "Show thumbnail",
		showThumbnailDesc: "Show the first image from the note as a thumbnail",
		thumbnailProperty: "Thumbnail property",
		thumbnailPropertyDesc: "Property name to use for the thumbnail image",
		thumbnailPosition: "Thumbnail position",
		thumbnailPositionDesc: "Choose whether the thumbnail should be on the left or right",
		left: "Left",
		right: "Right",
		thumbnails: "Thumbnails",
		pageStepSize: "Page step size",
		pageStepSizeDesc: 'Number of notes to skip with the "{previous}" and "{next}" commands',
		dateFormat: "Date format",
		dateFormatDesc: "Format for displaying dates older than 7 days",
		maxNotesToShow: "Maximum notes to show",
		maxNotesToShowDesc: "How many recent notes to display in the view",
		previewLines: "Preview lines",
		previewLinesDesc: "Number of text lines to show in the preview (0-3)",
		noPreview: "No preview",
		line: "line",
		lines: "lines",
		showTime: "Show time",
		showTimeDesc: "Show modification time next to files",
		showFolderName: "Show folder name",
		showFolderNameDesc: "Show the folder path underneath the note title",
		additionalExtensions: "Other file extensions",
		additionalExtensionsDesc: "Show files with these extensions too (one per line), for example html. Files that Obsidian opens as Markdown (for example .qmd through a plugin) show with the Markdown files.",
		boldTitles: "Bold note titles",
		boldTitlesDesc: "Show note titles in bold. Turn off to show them like files in the file explorer.",
		excludedFolders: "Excluded folders",
		excludedFoldersDesc: "Folders to exclude (one per line). Subfolders are excluded too.",
		excludedFiles: "Excluded files",
		excludedFilesDesc: "Files to exclude (one per line). A file name without a folder excludes the file in all folders.",
		excludedTags: "Excluded tags",
		excludedTagsDesc: "Tags to exclude (one per line). Nested tags are excluded too.",
		customProperty: "Custom Modified Date property",
		customPropertyDesc: "Frontmatter property for modification date. Used when you sort by modified date.",
		sortBy: "Sort by",
		sortByDesc: "Sort and group the notes by modified date or created date",
		sortByModified: "Modified date",
		sortByCreated: "Created date",
		fileTypes: "File types to show",
		showMarkdown: "Show Markdown files",
		showImages: "Show Image files",
		showPDF: "Show PDF files",
		showAudio: "Show Audio files",
		showVideo: "Show Video files",
		showCanvas: "Show Canvas files",
		showCSV: "Show CSV files",
		showBase: "Show Base files"
	},
	pl: {
		recentNotes: "Ostatnie notatki",
		pinned: "Przypięte",
		deleteFile: "Usuń plik",
		areYouSureDelete: 'Czy na pewno chcesz usunąć "{filename}"?',
		delete: "Usuń",
		cancel: "Anuluj",
		open: "Otwórz",
		openInNewTab: "Otwórz w nowej karcie",
		moveToPrevious: "Przejdź do poprzedniej notatki",
		moveToNext: "Przejdź do następnej notatki",
		moveToPreviousPage: "Przejdź do poprzedniej strony",
		moveToNextPage: "Przejdź do następnej strony",
		moveToStart: "Przejdź do początku",
		
		today: "Dzisiaj",
		yesterday: "Wczoraj",
		previous7days: "Poprzednie 7 dni",
		previous30days: "Poprzednie 30 dni",
		daysago: "dni temu",
		density: "Zagęszczenie",
		comfortable: "Wygodny",
		compact: "Kompaktowy",
		densityDesc: "Wybierz między wygodnym (domyślnym) a kompaktowym wyświetlaniem",
		showThumbnail: "Pokaż miniaturkę",
		showThumbnailDesc: "Pokaż pierwszy obraz z notatki jako miniaturkę",
		thumbnailProperty: "Właściwość miniaturki",
		thumbnailPropertyDesc: "Nazwa właściwości używanej do obrazu miniaturki",
		thumbnailPosition: "Pozycja miniaturki",
		thumbnailPositionDesc: "Wybierz, czy miniaturka ma być po lewej, czy po prawej stronie",
		left: "Lewo",
		right: "Prawo",
		thumbnails: "Miniaturki",
		pageStepSize: "Rozmiar kroku strony",
		pageStepSizeDesc: 'Liczba notatek do pominięcia przez komendy "{previous}" i "{next}"'
	},
	es: {
		recentNotes: "Notas recientes",
		pinned: "Fijadas",
		deleteFile: "Eliminar archivo",
		areYouSureDelete: '¿Estás seguro de que quieres eliminar "{filename}"?',
		delete: "Eliminar",
		cancel: "Cancelar",
		open: "Abrir",
		openInNewTab: "Abrir en nueva pestaña",
		moveToPrevious: "Ir a la nota anterior",
		moveToNext: "Ir a la siguiente nota",
		moveToPreviousPage: "Ir a la página anterior",
		moveToNextPage: "Ir a la página siguiente",
		moveToStart: "Ir al principio",
		
		today: "Hoy",
		yesterday: "Ayer",
		previous7days: "Últimos 7 días",
		previous30days: "Últimos 30 días",
		daysago: "días atrás",
		density: "Densidad",
		comfortable: "Cómodo",
		compact: "Compacto",
		densityDesc: "Elige entre visualización cómoda (predeterminada) o compacta",
		showThumbnail: "Mostrar miniatura",
		showThumbnailDesc: "Muestra la primera imagen de la nota como miniatura",
		thumbnailProperty: "Propiedad de miniatura",
		thumbnailPropertyDesc: "Nombre de la propiedad a utilizar para la imagen de miniatura",
		thumbnailPosition: "Posición de la miniatura",
		thumbnailPositionDesc: "Elige si la miniatura debe estar a la izquierda o a la derecha",
		left: "Izquierda",
		right: "Derecha",
		thumbnails: "Miniaturas",
		pageStepSize: "Tamaño del paso de página",
		pageStepSizeDesc: 'Número de notas a saltar con los comandos "{previous}" y "{next}"',
		dateFormat: "Formato de fecha",
		maxNotesToShow: "Máximo de notas a mostrar",
		previewLines: "Líneas de vista previa",
		showTime: "Mostrar hora",
		excludedFolders: "Carpetas excluidas",
		fileTypes: "Tipos de archivo a mostrar"
	},
	fr: {
		recentNotes: "Notes récentes",
		pinned: "Épinglées",
		deleteFile: "Supprimer le fichier",
		areYouSureDelete: 'Êtes-vous sûr de vouloir supprimer "{filename}" ?',
		delete: "Supprimer",
		cancel: "Annuler",
		open: "Ouvrir",
		openInNewTab: "Ouvrir dans un nouvel onglet",
		moveToPrevious: "Aller à la note précédente",
		moveToNext: "Aller à la note suivante",
		moveToPreviousPage: "Aller à la page précédente",
		moveToNextPage: "Aller à la page suivante",
		moveToStart: "Aller au début",
		
		today: "Aujourd'hui",
		yesterday: "Hier",
		previous7days: "7 derniers jours",
		previous30days: "30 derniers jours",
		daysago: "jours",
		density: "Densité",
		comfortable: "Confortable",
		compact: "Compact",
		densityDesc: "Choisissez entre l'affichage confortable (par défaut) ou compact",
		showThumbnail: "Afficher la miniature",
		showThumbnailDesc: "Affiche la première image de la note comme miniature",
		thumbnailProperty: "Propriété de la miniature",
		thumbnailPropertyDesc: "Nom de la propriété à utiliser pour l'image miniature",
		thumbnailPosition: "Position de la miniature",
		thumbnailPositionDesc: "Choisissez si la miniature doit être à gauche ou à droite",
		left: "Gauche",
		right: "Droite",
		thumbnails: "Miniatures",
		pageStepSize: "Taille du pas de page",
		pageStepSizeDesc: 'Nombre de notes à sauter avec les commandes « {previous} » et « {next} »',
		dateFormat: "Format de date",
		maxNotesToShow: "Nombre maximal de notes",
		previewLines: "Lignes d'aperçu",
		showTime: "Afficher l'heure",
		excludedFolders: "Dossiers exclus",
		fileTypes: "Types de fichiers à afficher"
	},
	de: {
		recentNotes: "Aktuelle Notizen",
		pinned: "Angeheftet",
		deleteFile: "Datei löschen",
		areYouSureDelete: 'Möchten Sie "{filename}" wirklich löschen?',
		delete: "Löschen",
		cancel: "Abbrechen",
		open: "Öffnen",
		openInNewTab: "In neuem Tab öffnen",
		moveToPrevious: "Zur vorherigen Notiz",
		moveToNext: "Zur nächsten Notiz",
		moveToPreviousPage: "Eine Seite nach oben",
		moveToNextPage: "Eine Seite nach unten",
		moveToStart: "Zum Anfang springen",
		
		today: "Heute",
		yesterday: "Gestern",
		previous7days: "Letzte 7 Tage",
		previous30days: "Letzte 30 Tage",
		daysago: "Tage her",
		density: "Dichte",
		comfortable: "Komfortabel",
		showThumbnailDesc: "Zeigt das erste Bild der Notiz als Vorschaubild an",
		compact: "Kompakt",
		densityDesc: "Wählen Sie zwischen komfortabler (Standard) oder kompakter Anzeige",
		showThumbnail: "Vorschaubild anzeigen",
		thumbnailProperty: "Eigenschaft für Vorschaubild",
		thumbnailPropertyDesc: "Name der Frontmatter-Eigenschaft, die für das Vorschaubild verwendet werden soll",
		thumbnailPosition: "Position des Vorschaubildes",
		thumbnailPositionDesc: "Wählen Sie, ob das Vorschaubild links oder rechts stehen soll",
		left: "Links",
		right: "Rechts",
		thumbnails: "Vorschaubilder",
		pageStepSize: "Sprungdistanz",
		pageStepSizeDesc: 'Anzahl der Notizen, die mit den Befehlen „{previous}“ und „{next}“ übersprungen werden',
		dateFormat: "Datumsformat",
		dateFormatDesc: "Format für die Anzeige von Daten, die älter als 7 Tage sind",
		maxNotesToShow: "Maximale Anzahl an Notizen",
		maxNotesToShowDesc: "Wie viele aktuelle Notizen in der Ansicht angezeigt werden sollen",
		previewLines: "Vorschauzeilen",
		previewLinesDesc: "Anzahl der Textzeilen in der Vorschau (0-3)",
		noPreview: "Keine Vorschau",
		line: "Zeile",
		lines: "Zeilen",
		showTime: "Zeit anzeigen",
		showTimeDesc: "Änderungszeitpunkt neben den Dateien anzeigen",
		showFolderName: "Ordnername anzeigen",
		showFolderNameDesc: "Den Ordnerpfad unter dem Notiztitel anzeigen",
		additionalExtensions: "Weitere Dateiendungen",
		additionalExtensionsDesc: "Dateien mit diesen Endungen ebenfalls anzeigen (eine pro Zeile), zum Beispiel html. Dateien, die Obsidian als Markdown öffnet (zum Beispiel .qmd über ein Plugin), werden mit den Markdown-Dateien angezeigt.",
		boldTitles: "Notiztitel fett",
		boldTitlesDesc: "Notiztitel fett anzeigen. Ausschalten, um sie wie Dateien im Datei-Explorer anzuzeigen.",
		excludedFolders: "Ausgeschlossene Ordner",
		excludedFoldersDesc: "Auszuschließende Ordner (einer pro Zeile). Unterordner werden ebenfalls ausgeschlossen.",
		excludedFiles: "Ausgeschlossene Dateien",
		excludedFilesDesc: "Auszuschließende Dateien (eine pro Zeile). Ein Dateiname ohne Ordner schließt die Datei in allen Ordnern aus.",
		excludedTags: "Ausgeschlossene Tags",
		excludedTagsDesc: "Auszuschließende Tags (einer pro Zeile). Verschachtelte Tags werden ebenfalls ausgeschlossen.",
		customProperty: "Eigene Eigenschaft für Änderungsdatum",
		customPropertyDesc: "Frontmatter-Eigenschaft, die für das Änderungsdatum verwendet werden soll. Wird verwendet, wenn nach Änderungsdatum sortiert wird.",
		sortBy: "Sortieren nach",
		sortByDesc: "Notizen nach Änderungsdatum oder Erstellungsdatum sortieren und gruppieren",
		sortByModified: "Änderungsdatum",
		sortByCreated: "Erstellungsdatum",
		fileTypes: "Anzuzeigende Dateitypen",
		showMarkdown: "Markdown-Dateien anzeigen",
		showImages: "Bilddateien anzeigen",
		showPDF: "PDF-Dateien anzeigen",
		showAudio: "Audiodateien anzeigen",
		showVideo: "Videodateien anzeigen",
		showCanvas: "Canvas-Dateien anzeigen",
		showCSV: "CSV-Dateien anzeigen",
		showBase: "Base-Dateien anzeigen"
	},
	it: {
		recentNotes: "Note recenti",
		pinned: "Appuntate",
		deleteFile: "Elimina file",
		areYouSureDelete: 'Sei sicuro di voler eliminare "{filename}"?',
		delete: "Elimina",
		cancel: "Annulla",
		open: "Apri",
		openInNewTab: "Apri in nuova scheda",
		moveToPrevious: "Vai alla nota precedente",
		moveToNext: "Vai alla nota successiva",
		moveToPreviousPage: "Vai alla pagina precedente",
		moveToNextPage: "Vai alla pagina successiva",
		moveToStart: "Vai all'inizio",
		
		today: "Oggi",
		yesterday: "Ieri",
		previous7days: "Ultimi 7 giorni",
		previous30days: "Ultimi 30 giorni",
		daysago: "giorni fa",
		density: "Densità",
		comfortable: "Comoda",
		compact: "Compatta",
		densityDesc: "Scegli tra la visualizzazione comoda (predefinita) o compatta",
		showThumbnail: "Mostra miniatura",
		showThumbnailDesc: "Mostra la prima immagine della nota come miniatura",
		thumbnailProperty: "Proprietà miniatura",
		thumbnailPropertyDesc: "Nome della proprietà da utilizzare per l'immagine in miniatura",
		thumbnailPosition: "Posizione miniatura",
		thumbnailPositionDesc: "Scegli se la miniatura deve essere a sinistra o a destra",
		left: "Sinistra",
		right: "Destra",
		thumbnails: "Miniature",
		pageStepSize: "Ampiezza salto pagina",
		pageStepSizeDesc: 'Numero di note da saltare con i comandi "{previous}" e "{next}"',
		dateFormat: "Formato data",
		maxNotesToShow: "Note massime da mostrare",
		previewLines: "Linee di anteprima",
		showTime: "Mostra ora",
		excludedFolders: "Cartelle escluse",
		fileTypes: "Tipi di file da mostrare"
	},
	ja: {
		recentNotes: "最近のノート",
		pinned: "固定済み",
		deleteFile: "ファイルを削除",
		areYouSureDelete: '"{filename}"を削除してもよろしいですか？',
		delete: "削除",
		cancel: "キャンセル",
		open: "開く",
		openInNewTab: "新しいタブで開く",
		moveToPrevious: "前のノートへ",
		moveToNext: "次のノートへ",
		moveToPreviousPage: "前のページへ",
		moveToNextPage: "次のページへ",
		moveToStart: "最初へ移動",
		
		today: "今日",
		yesterday: "昨日",
		previous7days: "過去7日間",
		previous30days: "過去30日間",
		daysago: "日前",
		density: "表示密度",
		comfortable: "標準",
		compact: "コンパクト",
		densityDesc: "標準（デフォルト）またはコンパクト表示を選択してください",
		showThumbnail: "サムネイルを表示",
		showThumbnailDesc: "ノートの最初の画像をサムネイルとして表示します",
		thumbnailProperty: "サムネイルのプロパティ",
		thumbnailPropertyDesc: "サムネイル画像に使用するプロパティ名",
		thumbnailPosition: "サムネイルの位置",
		thumbnailPositionDesc: "サムネイルを左側に表示するか右側に表示するかを選択します",
		left: "左",
		right: "右",
		thumbnails: "サムネイル",
		pageStepSize: "ページ移動幅",
		pageStepSizeDesc: '「{previous}」と「{next}」コマンドでスキップするノートの数'
	},
	ko: {
		recentNotes: "최근 노트",
		pinned: "고정됨",
		deleteFile: "파일 삭제",
		areYouSureDelete: '"{filename}"을(를) 삭제하시겠습니까?',
		delete: "삭제",
		cancel: "취소",
		open: "열기",
		openInNewTab: "새 탭에서 열기",
		moveToPrevious: "이전 노트로",
		moveToNext: "다음 노트로",
		moveToPreviousPage: "이전 페이지로",
		moveToNextPage: "다음 페이지로",
		moveToStart: "처음으로 이동",
		
		today: "오늘",
		yesterday: "어제",
		previous7days: "지난 7일",
		previous30days: "지난 30일",
		daysago: "일 전",
		density: "표시 밀도",
		comfortable: "보통",
		compact: "조밀하게",
		densityDesc: "보통(기본값) 또는 조밀하게 표시 중에서 선택하십시오",
		showThumbnail: "썸네일 표시",
		showThumbnailDesc: "노트의 첫 번째 이미지를 썸네일로 표시합니다",
		thumbnailProperty: "썸네일 속성",
		thumbnailPropertyDesc: "썸네일 이미지에 사용할 속성 이름",
		thumbnailPosition: "썸네일 위치",
		thumbnailPositionDesc: "썸네일을 왼쪽이나 오른쪽에 표시할지 선택하십시오",
		left: "왼쪽",
		right: "오른쪽",
		thumbnails: "썸네일",
		pageStepSize: "페이지 이동 단계",
		pageStepSizeDesc: '"{previous}" 및 "{next}" 명령으로 건너뛸 노트 수'
	},
	zh: {
		recentNotes: "最近笔记",
		pinned: "已置顶",
		deleteFile: "删除文件",
		areYouSureDelete: '确定要删除"{filename}"吗？',
		delete: "删除",
		cancel: "取消",
		open: "打开",
		openInNewTab: "在新标签页中打开",
		moveToPrevious: "移至上一个笔记",
		moveToNext: "移至下一个笔记",
		moveToPreviousPage: "移至上一页",
		moveToNextPage: "移至下一页",
		moveToStart: "移至开头",
		
		today: "今天",
		yesterday: "昨天",
		previous7days: "最近7天",
		previous30days: "最近30天",
		daysago: "天前",
		density: "显示密度",
		comfortable: "舒适",
		compact: "紧凑",
		densityDesc: "选择舒适（默认）或紧凑显示",
		showThumbnail: "显示缩略图",
		showThumbnailDesc: "将笔记中的第一张图片显示为缩略图",
		thumbnailProperty: "缩略图属性",
		thumbnailPropertyDesc: "用于缩略图的属性名称",
		thumbnailPosition: "缩略图位置",
		thumbnailPositionDesc: "选择缩略图显示在左侧还是右侧",
		left: "左侧",
		right: "右侧",
		thumbnails: "缩略图",
		pageStepSize: "页面跳转步长",
		pageStepSizeDesc: '使用“{previous}”和“{next}”命令时跳过的笔记数量'
	},
	ru: {
		recentNotes: "Недавние заметки",
		pinned: "Закреплённые",
		deleteFile: "Удалить файл",
		areYouSureDelete: 'Вы уверены, что хотите удалить "{filename}"?',
		delete: "Удалить",
		cancel: "Отмена",
		open: "Открыть",
		openInNewTab: "Открыть в новой вкладке",
		moveToPrevious: "К предыдущей заметке",
		moveToNext: "К следующей заметке",
		moveToPreviousPage: "На страницу вверх",
		moveToNextPage: "На страницу вниз",
		moveToStart: "В начало",
		
		today: "Сегодня",
		yesterday: "Вчера",
		previous7days: "Последние 7 дней",
		previous30days: "Последние 30 дней",
		daysago: "дней назад",
		density: "Плотность",
		comfortable: "Уютный",
		compact: "Компактный",
		densityDesc: "Выберите между уютным (по умолчанию) или компактным отображением",
		showThumbnail: "Показывать миниатюры",
		showThumbnailDesc: "Показывать первое изображение из заметки как миниатюру",
		thumbnailProperty: "Свойство миниатюры",
		thumbnailPropertyDesc: "Имя свойства для использования в качестве миниатюры",
		thumbnailPosition: "Положение миниатюры",
		thumbnailPositionDesc: "Выберите, должна ли миниатюра быть слева или справа",
		left: "Слева",
		right: "Справа",
		thumbnails: "Миниатюры",
		pageStepSize: "Шаг страницы",
		pageStepSizeDesc: 'Количество заметок для пропуска командами «{previous}» и «{next}»',
		dateFormat: "Формат даты",
		maxNotesToShow: "Максимум заметок для показа",
		previewLines: "Строк предпросмотра",
		showTime: "Показывать время",
		excludedFolders: "Исключенные папки",
		fileTypes: "Типы файлов для показа"
	},
	pt: {
		recentNotes: "Notas recentes",
		pinned: "Fixadas",
		deleteFile: "Eliminar ficheiro",
		areYouSureDelete: 'Tem a certeza que pretende eliminar "{filename}"?',
		delete: "Eliminar",
		cancel: "Cancelar",
		open: "Abrir",
		openInNewTab: "Abrir em novo separador",
		moveToPrevious: "Ir para a nota anterior",
		moveToNext: "Ir para a próxima nota",
		moveToPreviousPage: "Ir para a página anterior",
		moveToNextPage: "Ir para a página seguinte",
		moveToStart: "Ir para o início",
		
		today: "Hoje",
		yesterday: "Ontem",
		previous7days: "Últimos 7 dias",
		previous30days: "Últimos 30 dias",
		daysago: "dias atrás",
		density: "Densidade",
		comfortable: "Confortável",
		compact: "Compacto",
		densityDesc: "Escolha entre a exibição confortável (padrão) ou compacta",
		showThumbnail: "Mostrar miniatura",
		showThumbnailDesc: "Mostrar a primeira imagem da nota como miniatura",
		thumbnailProperty: "Propriedade da miniatura",
		thumbnailPropertyDesc: "Nome da propriedade a utilizar para a imagem da miniatura",
		thumbnailPosition: "Posição da miniatura",
		thumbnailPositionDesc: "Escolha se a miniatura deve estar à esquerda ou à direita",
		left: "Esquerda",
		right: "Direita",
		thumbnails: "Miniaturas",
		pageStepSize: "Tamanho do passo de página",
		pageStepSizeDesc: 'Número de notas a saltar com os comandos "{previous}" e "{next}"'
	},
	"pt-br": {
		recentNotes: "Notas recentes",
		pinned: "Fixadas",
		deleteFile: "Excluir arquivo",
		areYouSureDelete: 'Tem certeza que deseja excluir "{filename}"?',
		delete: "Excluir",
		cancel: "Cancelar",
		open: "Abrir",
		openInNewTab: "Abrir em nova aba",
		moveToPrevious: "Ir para nota anterior",
		moveToNext: "Ir para próxima nota",
		moveToPreviousPage: "Ir para a página anterior",
		moveToNextPage: "Ir para a página seguinte",
		moveToStart: "Ir para o início",
		
		today: "Hoje",
		yesterday: "Ontem",
		previous7days: "Últimos 7 dias",
		previous30days: "Últimos 30 dias",
		daysago: "dias atrás",
		density: "Densidade",
		comfortable: "Confortável",
		compact: "Compacto",
		densityDesc: "Escolha entre a exibição confortável (padrão) ou compacta",
		showThumbnail: "Exibir miniatura",
		showThumbnailDesc: "Exibe a primeira imagem da nota como miniatura",
		thumbnailProperty: "Propriedade da miniatura",
		thumbnailPropertyDesc: "Nome da propriedade a ser usada para a imagem da miniatura",
		thumbnailPosition: "Posição da miniatura",
		thumbnailPositionDesc: "Escolha se a miniatura deve ficar à esquerda ou à direita",
		left: "Esquerda",
		right: "Direita",
		thumbnails: "Miniaturas",
		pageStepSize: "Tamanho do salto de página",
		pageStepSizeDesc: 'Número de notas a saltar com os comandos "{previous}" e "{next}"'
	},
	hu: {
		recentNotes: "Legutóbbi jegyzetek",
		pinned: "Kitűzve",
		deleteFile: "Fájl törlése",
		areYouSureDelete: 'Biztos, hogy törölni akarod ezt: "{filename}"?',
		delete: "Törlés",
		cancel: "Mégsem",
		open: "Megnyitás",
		openInNewTab: "Megnyitás új lapon",
		moveToPrevious: "Ugrás az előző jegyzetre",
		moveToNext: "Ugrás az következő jegyzetre",
		moveToPreviousPage: "Ugrás az előző oldalra",
		moveToNextPage: "Ugrás a következő oldalra",
		moveToStart: "Ugrás az elejére",
		
		today: "Ma",
		yesterday: "Tegnap",
		previous7days: "Utolsó 7 nap",
		previous30days: "Utolsó 30 nap",
		daysago: "napja",
		density: "Sűrűség",
		comfortable: "Kényelmes",
		compact: "Kompakt",
		densityDesc: "Válassz a kényelmes (alapértelmezett) vagy a kompakt megjelenítés között",
		showThumbnail: "Vorschaubild mutatása",
		showThumbnailDesc: "A jegyzet első képének megjelenítése miniatűrként",
		thumbnailProperty: "Vorschaubild tulajdonság",
		thumbnailPropertyDesc: "A miniatűrhöz használt tulajdonság neve",
		thumbnailPosition: "Vorschaubild pozíciója",
		thumbnailPositionDesc: "Válaszd ki, hogy a miniatűr bal vagy jobb oldalon legyen-e",
		left: "Bal",
		right: "Jobb",
		thumbnails: "Miniatűrök",
		pageStepSize: "Oldallépés mérete",
		pageStepSizeDesc: 'Az „{previous}” és „{next}” parancsokkal átugrandó jegyzetek száma'
	}
};

// Helper functions to get current locale and translate keys
const getObsidianLanguage = (): string => {
	return getLanguage().toLowerCase() || 'en';
};

function getLocale(app: App): string {
	return getObsidianLanguage();
}

// Make a typed exclusion entry comparable with vault paths:
// lower case, forward slashes, no leading or trailing slash.
function normalizeExcludedPath(entry: string): string {
	return entry.trim().replace(/\\/g, '/').replace(/^\/+|\/+$/g, '').toLowerCase();
}

// A file name without a folder matches the file in every folder. A path matches one file.
// The extension is optional, so "Projects/todo" matches "Projects/todo.md".
function matchesExcludedFile(file: TFile, entry: string): boolean {
	const excluded = normalizeExcludedPath(entry);
	if (!excluded) return false;
	const target = excluded.includes('/') ? file.path.toLowerCase() : file.name.toLowerCase();
	return target === excluded || target === `${excluded}.${file.extension.toLowerCase()}`;
}

// Extensions match with or without a leading "." or "*.", in any case.
function normalizeExtension(entry: string): string {
	return entry.trim().replace(/^\*?\./, '').toLowerCase();
}

// Tags match with or without "#".
function normalizeTag(tag: string): string {
	return tag.trim().replace(/^#/, '').toLowerCase();
}

function translateGlobal(app: App, key: string): string {
	const lang = getLocale(app);
	if (LOCALES[lang] && LOCALES[lang][key]) {
		return LOCALES[lang][key];
	}
	return LOCALES['en'][key];
}

const VIEW_TYPE_RECENT_NOTES = "recent-notes-view";

class RecentNotesView extends ItemView {
	plugin: RecentNotesPlugin;
	private refreshTimeout: number | null = null;
	private lastActiveFile: string | null = null;
	private firstLineCache: Map<string, { line: string, timestamp: number }> = new Map();
	private thumbnailCache: Map<string, { url: string | null, timestamp: number }> = new Map();
	// Images that did not load (for example a remote image that returns 404). The list does not
	// request them again until the next cache cleanup, so each refresh does not add a new console error.
	private failedThumbnailUrls = new Set<string>();
	private readonly MAX_FILE_SIZE_FOR_PREVIEW = 100 * 1024; // 100 KB
	private readonly CACHE_DURATION = 5 * 60 * 1000; // 5 minutes
	private lastEditedFile: string | null = null;
	private currentFileIndex: number = -1;
	private currentRefreshId: number = 0;
	// Set only by keyboard navigation commands. Opening a note in any other way keeps the list scroll position.
	private pathToRevealAfterRefresh: string | null = null;

	constructor(leaf: WorkspaceLeaf, plugin: RecentNotesPlugin) {
		super(leaf);
		this.plugin = plugin;
		this.containerEl.addClass('recent-notes-view');
	}

	public moveToAdjacentNote(direction: 'up' | 'down'): void {
		const files = this.getRecentFiles();
		if (files.length === 0) return;

		// Try to find current file index based on focused element first
		const focusedElement = this.containerEl.doc.activeElement;
		const focusedFilePath = focusedElement?.closest('.recent-note-item')?.getAttribute('data-path');
		
		let currentIndex = -1;
		if (focusedFilePath) {
			currentIndex = files.findIndex(f => f.path === focusedFilePath);
		}

		// If no focused element or not in list, fallback to active file
		if (currentIndex === -1) {
			const activeFile = this.app.workspace.getActiveFile();
			if (activeFile) {
				currentIndex = files.findIndex(f => f.path === activeFile.path);
			}
		}

		if (currentIndex === -1) {
			// If still not found, select first or last file depending on direction
			const targetFile = direction === 'up' ? files[files.length - 1] : files[0];
			this.openFileFromKeyboardNavigation(targetFile);
			return;
		}

		// Calculate next index
		let nextIndex = direction === 'up' ? currentIndex - 1 : currentIndex + 1;

		// Handle wrapping - only wrap when going down
		if (nextIndex < 0) {
			// When going up and at the first note, do nothing
			return;
		} else if (nextIndex >= files.length) {
			nextIndex = 0;
		}

		this.openFileFromKeyboardNavigation(files[nextIndex]);
	}

	public moveToAdjacentNotePage(direction: 'up' | 'down'): void {
		const files = this.getRecentFiles();
		if (files.length === 0) return;

		// Try to find current file index based on focused element first
		const focusedElement = this.containerEl.doc.activeElement;
		const focusedFilePath = focusedElement?.closest('.recent-note-item')?.getAttribute('data-path');
		
		let currentIndex = -1;
		if (focusedFilePath) {
			currentIndex = files.findIndex(f => f.path === focusedFilePath);
		}

		// If no focused element or not in list, fallback to active file
		if (currentIndex === -1) {
			const activeFile = this.app.workspace.getActiveFile();
			if (activeFile) {
				currentIndex = files.findIndex(f => f.path === activeFile.path);
			}
		}

		if (currentIndex === -1) {
			const targetFile = direction === 'up' ? files[files.length - 1] : files[0];
			this.openFileFromKeyboardNavigation(targetFile);
			return;
		}

		// Skip notes based on setting for page up/down
		const pageSize = this.plugin.settings.pageStepSize;
		let nextIndex = direction === 'up' ? currentIndex - pageSize : currentIndex + pageSize;
		
		if (nextIndex < 0) {
			nextIndex = 0;
		} else if (nextIndex >= files.length) {
			nextIndex = files.length - 1;
		}

		if (nextIndex !== currentIndex) {
			this.openFileFromKeyboardNavigation(files[nextIndex]);
		}
	}

	// Keyboard navigation moves the selection through the list, so the list follows it.
	private openFileFromKeyboardNavigation(file: TFile): void {
		this.pathToRevealAfterRefresh = file.path;
		void this.openFile(file, true);
	}

	public async moveToStart(): Promise<void> {
		const files = this.getRecentFiles();
		if (files.length === 0) return;
		await this.openFile(files[0]);
		
		// Also scroll to the very top to show the section header
		// Using a small timeout to ensure it happens after openFile's own scrolling
		window.setTimeout(() => {
			const container = this.containerEl.children[1];
			if (container) {
				container.scrollTo({ top: 0, behavior: 'smooth' });
			}
		}, 50);
	}


	// The date that sorts and groups a note, and that the list shows (UNIX timestamp, in milliseconds).
	// It is the modified or the created date, as the settings say. When you sort by modified date,
	// a frontmatter property can replace the file date.
	private getNoteTime(file: TFile): number {
		if (this.plugin.settings.sortBy === 'created') return file.stat.ctime;
		const property = this.plugin.settings.propertyModified;
		if (property) {
			const value: unknown = this.app.metadataCache.getFileCache(file)?.frontmatter?.[property];
			if (typeof value === 'string' || typeof value === 'number') {
				const time = new Date(value).getTime();
				if (!Number.isNaN(time)) return time;
			}
		}
		return file.stat.mtime;
	}

	private getRecentFiles(): TFile[] {
		const files = this.app.vault.getFiles()
			.filter(file => this.shouldRefreshForFile(file));

		// Get all pinned files that still exist regardless of modification time
		const pinnedFiles = files
			.filter(file => this.plugin.settings.pinnedNotes.includes(file.path))
			.sort((a, b) => this.getNoteTime(b) - this.getNoteTime(a));

		// Get unpinned files sorted by note time
		const unpinnedFiles = files
			.filter(file => !this.plugin.settings.pinnedNotes.includes(file.path))
			.sort((a, b) => this.getNoteTime(b) - this.getNoteTime(a))
			// Only limit the number of unpinned files to show
			.slice(0, this.plugin.settings.maxNotesToShow - pinnedFiles.length);

		// Combine pinned and unpinned files - pinned notes are always included
		return [...pinnedFiles, ...unpinnedFiles];
	}

	public async openFile(file: TFile, keepFocus: boolean = false, newTab: boolean = false): Promise<void> {
		const leaf = this.app.workspace.getLeaf(newTab);
		if (leaf) {
			await leaf.openFile(file, { active: !keepFocus });
			
			if (!this.isMarkdownFile(file)) {
				window.setTimeout(() => {
					this.debouncedRefresh();
				}, 50);
			}
		}
	}

	private revealNoteInList(container: Element, path: string) {
		const allItems = Array.from(container.querySelectorAll('.recent-note-item'));
		const itemIndex = allItems.findIndex(item => item.getAttribute('data-path') === path);
		if (itemIndex === -1) return;
		if (itemIndex < 5) {
			// Scroll to top so time header or pinned section is visible
			container.scrollTo({ top: 0, behavior: 'smooth' });
		} else {
			allItems[itemIndex].scrollIntoView({ block: 'nearest', behavior: 'smooth' });
		}
	}

	private clearOldCache() {
		const now = Date.now();
		for (const [path, data] of this.firstLineCache.entries()) {
			if (now - data.timestamp > this.CACHE_DURATION) {
				this.firstLineCache.delete(path);
			}
		}
		for (const [path, data] of this.thumbnailCache.entries()) {
			if (now - data.timestamp > this.CACHE_DURATION) {
				this.thumbnailCache.delete(path);
			}
		}
		this.failedThumbnailUrls.clear();
	}

	private debouncedRefresh = () => {
		if (this.refreshTimeout !== null) {
			window.clearTimeout(this.refreshTimeout);
		}
		this.refreshTimeout = window.setTimeout(() => {
			this.refreshTimeout = null;
			void this.refreshView();
		}, 20);
	};

	// True for files that Obsidian opens in its Markdown view: .md, and extensions that other plugins
	// register for Markdown (for example .qmd). The view registry is not in the public API,
	// so without it only .md counts.
	private isMarkdownFile(file: TFile): boolean {
		const ext = file.extension.toLowerCase();
		if (ext === 'md') return true;
		const viewRegistry = (this.app as App & { viewRegistry?: { getTypeByExtension?: (extension: string) => string | undefined } }).viewRegistry;
		return viewRegistry?.getTypeByExtension?.(ext) === 'markdown';
	}

	private shouldRefreshForFile(file: TFile | null): boolean {
		if (!file) return false;
		// Removed the lastActiveFile check to ensure the active file is not filtered out
		// Check if file is in excluded folder
		const filePath = file.path.toLowerCase();
		const isInExcludedFolder = this.plugin.settings.excludedFolders.some(entry => {
			const folder = normalizeExcludedPath(entry);
			return folder !== '' && filePath.startsWith(folder + '/');
		});
		if (isInExcludedFolder) return false;

		// Check if file is in excluded files list
		if (this.plugin.settings.excludedFiles.some(entry => matchesExcludedFile(file, entry))) return false;

		// Check if file has excluded tags. A parent tag also excludes its nested tags.
		const excludedTags = this.plugin.settings.excludedTags.map(normalizeTag).filter(tag => tag !== '');
		if (excludedTags.length > 0) {
			const fileCache = this.app.metadataCache.getFileCache(file);
			const fileTags = (fileCache ? getAllTags(fileCache) ?? [] : []).map(normalizeTag);
			const hasExcludedTag = fileTags.some(fileTag =>
				excludedTags.some(tag => fileTag === tag || fileTag.startsWith(tag + '/')));
			if (hasExcludedTag) return false;
		}

		// Check if file type is enabled in settings
		const ext = file.extension.toLowerCase();
		return (
			(this.plugin.settings.showMarkdownFiles && this.isMarkdownFile(file)) ||
			(this.plugin.settings.showImageFiles && ['png', 'jpg', 'jpeg', 'gif', 'bmp', 'svg'].includes(ext)) ||
			(this.plugin.settings.showPDFFiles && ext === 'pdf') ||
			(this.plugin.settings.showAudioFiles && ['mp3', 'wav', 'm4a', 'ogg', '3gp', 'flac', 'webm', 'aac'].includes(ext)) ||
			(this.plugin.settings.showVideoFiles && ['mp4', 'webm', 'ogv', 'mov', 'mkv'].includes(ext)) ||
			(this.plugin.settings.showCanvasFiles && ext === 'canvas') ||
			(this.plugin.settings.showCSVFiles && ext === 'csv') ||
			(this.plugin.settings.showBaseFiles && ext === 'base') ||
			this.plugin.settings.additionalExtensions.some(entry => normalizeExtension(entry) === ext)
		);
	}

	public clearCache(): void {
		this.firstLineCache.clear();
		this.thumbnailCache.clear();
		this.failedThumbnailUrls.clear();
	}

	getViewType(): string {
		return VIEW_TYPE_RECENT_NOTES;
	}

	getDisplayText(): string {
		return this.plugin.translate("recentNotes");
	}

	public getIcon(): string {
		return 'clock-10';
	}

	private cleanMarkdownFormatting(text: string): string {
		// Remove headers (#, ##, etc.)
		text = text.replace(/^#+\s+/g, '');
		
		// Remove bold/italic markers
		text = text.replace(/[*_]{1,3}([^*_]+)[*_]{1,3}/g, '$1');
		
		// Remove strikethrough
		text = text.replace(/~~([^~]+)~~/g, '$1');
		
		// Remove horizontal rules
		text = text.replace(/^[-*_]{3,}\s*$/g, '');
		
		// Remove link formatting but keep text
		text = text.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1');
		
		// Remove all backticks (including standalone)
		text = text.replace(/`+/g, '');
		
		// Remove blockquotes
		text = text.replace(/^>\s+/g, '');
		
		// Remove task list markers
		text = text.replace(/^- \[[x ]\]\s+/i, '');
		
		// Remove list markers
		text = text.replace(/^[-*+]\s+/g, '');
		text = text.replace(/^\d+\.\s+/g, '');

		// Remove URLs and web addresses
		text = text.replace(/https?:\/\//g, '');
		text = text.replace(/www\./g, '');
		
		return text.trim();
	}

	private async getThumbnail(file: TFile): Promise<string | null> {
		if (!this.isMarkdownFile(file)) {
			if (['png', 'jpg', 'jpeg', 'gif', 'bmp', 'svg'].includes(file.extension.toLowerCase())) {
				return this.app.vault.adapter.getResourcePath(file.path);
			}
			return null;
		}

		const cached = this.thumbnailCache.get(file.path);
		if (cached && Date.now() - cached.timestamp < this.CACHE_DURATION) {
			return cached.url;
		}

		let thumbnailUrl: string | null = null;

		try {
			const fileCache = this.app.metadataCache.getFileCache(file);
			
			// 1. Check frontmatter property
			if (fileCache?.frontmatter && this.plugin.settings.thumbnailProperty) {
				const propertyValue = fileCache.frontmatter[this.plugin.settings.thumbnailProperty];
				if (propertyValue && typeof propertyValue === 'string') {
					const linkedFile = this.app.metadataCache.getFirstLinkpathDest(propertyValue, file.path);
					if (linkedFile) {
						thumbnailUrl = this.app.vault.adapter.getResourcePath(linkedFile.path);
					} else if (propertyValue.startsWith('http')) {
						thumbnailUrl = propertyValue;
					}
				}
			}

			// 2. Check for first image in content if not found in frontmatter
			if (!thumbnailUrl) {
				const content = await this.app.vault.cachedRead(file);
				
				// Match ![[image.png]] or ![] (image.png)
				const wikiMatch = content.match(/!\[\[(.*?)\]\]/);
				const mdMatch = content.match(/!\[.*?\]\((.*?)\)/);
				
				let firstImagePath: string | null = null;
				if (wikiMatch) {
					firstImagePath = wikiMatch[1].split('|')[0];
				} else if (mdMatch) {
					firstImagePath = mdMatch[1];
				}

				if (firstImagePath) {
					if (firstImagePath.startsWith('http')) {
						thumbnailUrl = firstImagePath;
					} else {
						const linkedFile = this.app.metadataCache.getFirstLinkpathDest(firstImagePath, file.path);
						if (linkedFile) {
							thumbnailUrl = this.app.vault.adapter.getResourcePath(linkedFile.path);
						}
					}
				}
			}
		} catch (e) {
			console.error("Error getting thumbnail", e);
		}

		this.thumbnailCache.set(file.path, { url: thumbnailUrl, timestamp: Date.now() });
		return thumbnailUrl;
	}

	private renderThumbnail(itemWrapper: HTMLElement, url: string | null) {
		const thumbnailContainer = itemWrapper.createDiv({
			cls: 'recent-note-thumbnail-container'
		});
		const showNoThumbnail = () => {
			itemWrapper.removeClass('has-thumbnail');
			itemWrapper.addClass('no-thumbnail');
			thumbnailContainer.addClass('hidden-thumbnail');
		};

		if (!url || this.failedThumbnailUrls.has(url)) {
			showNoThumbnail();
			return;
		}

		itemWrapper.addClass('has-thumbnail');
		// "loading" before "src": images below the visible part of the list load only when you scroll to them
		const image = thumbnailContainer.createEl('img', {
			attr: { loading: 'lazy', src: url },
			cls: 'recent-note-thumbnail'
		});
		image.addEventListener('error', () => {
			this.failedThumbnailUrls.add(url);
			image.remove();
			showNoThumbnail();
		}, { once: true });
	}

	async getFirstLineOfFile(file: TFile): Promise<string> {
		const ext = file.extension.toLowerCase();
		
		// For non-markdown files, return file type and size
		if (!this.isMarkdownFile(file)) {
			const size = file.stat.size;
			let sizeStr = '';
			if (size < 1024) {
				sizeStr = `${size} B`;
			} else if (size < 1024 * 1024) {
				sizeStr = `${(size / 1024).toFixed(1)} KB`;
			} else {
				sizeStr = `${(size / (1024 * 1024)).toFixed(1)} MB`;
			}
			
			if (['png', 'jpg', 'jpeg', 'gif', 'bmp', 'svg'].includes(ext)) {
				return `Image file • ${sizeStr}`;
			} else if (ext === 'pdf') {
				return `PDF document • ${sizeStr}`;
			} else if (['mp3', 'wav', 'm4a', 'ogg', '3gp', 'flac', 'webm', 'aac'].includes(ext)) {
				return `Audio file • ${sizeStr}`;
			} else if (['mp4', 'webm', 'ogv', 'mov', 'mkv'].includes(ext)) {
				return `Video file • ${sizeStr}`;
			} else if (ext === 'canvas') {
				return 'Canvas file';
			} else if (ext === 'csv') {
				// Skip large CSV files
				if (file.stat.size > this.MAX_FILE_SIZE_FOR_PREVIEW) {
					return `CSV file • ${sizeStr}`;
				}

				// Check cache first
				const cached = this.firstLineCache.get(file.path);
				if (cached && Date.now() - cached.timestamp < this.CACHE_DURATION) {
					return cached.line;
				}

				// For CSV files, show first line (usually headers)
				try {
					const content = await this.app.vault.cachedRead(file);
					const firstLine = content.split('\n')[0]?.trim();
					if (firstLine) {
						// Truncate if too long
						const preview = firstLine.length > 50 ? firstLine.slice(0, 47) + '...' : firstLine;
						const result = `CSV • ${preview} • ${sizeStr}`;
						// Cache the result
						this.firstLineCache.set(file.path, { line: result, timestamp: Date.now() });
						return result;
					}
					return `CSV file • ${sizeStr}`;
				} catch {
					return `CSV file • ${sizeStr}`;
				}
			} else if (ext === 'base') {
				return `Base file • ${sizeStr}`;
			}
			return `${ext.toUpperCase()} file • ${sizeStr}`;
		}

		// Skip large markdown files
		if (file.stat.size > this.MAX_FILE_SIZE_FOR_PREVIEW) {
			return 'Large markdown file';
		}

		// Check cache first for markdown files
		const cached = this.firstLineCache.get(file.path);
		if (cached && Date.now() - cached.timestamp < this.CACHE_DURATION) {
			return cached.line;
		}

		// For markdown files, show first non-empty line
		try {
			const content = await this.app.vault.cachedRead(file);
			const lines = content.split('\n');
			
			// Skip YAML frontmatter if present
			let startIndex = 0;
			if (lines[0]?.trim() === '---') {
				for (let i = 1; i < lines.length; i++) {
					if (lines[i]?.trim() === '---') {
						startIndex = i + 1;
						break;
					}
				}
			}
			
			// Find first non-empty line after frontmatter
			let previewLines: string[] = [];
			for (let i = startIndex; i < lines.length && previewLines.length < this.plugin.settings.previewLines; i++) {
				const line = lines[i]?.trim();
				if (line && line !== '---') {
					const cleanedLine = this.cleanMarkdownFormatting(line);
					if (cleanedLine) {
						previewLines.push(cleanedLine);
					}
				}
			}
			
			if (previewLines.length > 0) {
				const preview = previewLines.join('\n');
				// Cache the result
				this.firstLineCache.set(file.path, { line: preview, timestamp: Date.now() });
				return preview;
			}
			
			return 'No additional text';
		} catch {
			return 'Error reading file';
		}
	}

	getTimeSection(date: moment.Moment): string {
		const now = moment();
		if (date.isSame(now, 'day')) return this.plugin.translate('today');
		if (date.isSame(now.clone().subtract(1, 'day'), 'day')) return this.plugin.translate('yesterday');
		if (date.isAfter(now.clone().subtract(7, 'days'))) return this.plugin.translate('previous7days');
		if (date.isAfter(now.clone().subtract(30, 'days'))) return this.plugin.translate('previous30days');
		
		// For dates in current year, show month name with the first letter uppercase
		if (date.isSame(now, 'year')) {
			let monthName = date.format('MMMM');
			return monthName.charAt(0).toUpperCase() + monthName.slice(1);
		}
		return date.format('YYYY');
	}

	private scrollToTodaySection() {
		const container = this.containerEl.children[1];
		const sections = Array.from(container.querySelectorAll('h6'));
		const todayText = this.plugin.translate('today');
		for (const section of sections) {
			if (section.textContent === todayText) {
				// Only scroll if current scroll position is more than 300px
				if (container.scrollTop > 300) {
					section.scrollIntoView({ behavior: 'smooth', block: 'start' });
				}
				break;
			}
		}
	}

	async refreshView() {
		const container = this.containerEl.children[1];
		if (!container) return;

		const refreshId = ++this.currentRefreshId;
		const scrollTop = container.scrollTop;
		const focusedElement = this.containerEl.doc.activeElement;
		const focusedFilePath = focusedElement?.closest('.recent-note-item')?.getAttribute('data-path');
		const oldActiveFilePath = this.lastActiveFile;
		
		// Build the new list off-screen. It replaces the old list in one step at the end, so the
		// view never shows a partly built list while files load (no flicker, no scroll jump).
		const list = container.win.createFragment();
		
		// Get all files that match our filter criteria
		const allMatchingFiles = this.app.vault.getFiles()
			.filter(file => this.shouldRefreshForFile(file));
		
		// Get all pinned files that still exist
		const pinnedFiles = allMatchingFiles
			.filter(file => this.plugin.settings.pinnedNotes.includes(file.path))
			.sort((a, b) => this.getNoteTime(b) - this.getNoteTime(a));
		
		// Get unpinned files
		const unpinnedFiles = allMatchingFiles
			.filter(file => !this.plugin.settings.pinnedNotes.includes(file.path))
			.sort((a, b) => this.getNoteTime(b) - this.getNoteTime(a))
			.slice(0, this.plugin.settings.maxNotesToShow - pinnedFiles.length);
		
		// Combine for UI reference
		const files = [...pinnedFiles, ...unpinnedFiles];

		let currentSection = '';
		const activeFile = this.app.workspace.getActiveFile();
		const wasEditedFileMovedToTop = this.lastEditedFile && files[0]?.path === this.lastEditedFile;
		const isTopFilePinned = files[0] && this.plugin.settings.pinnedNotes.includes(files[0].path);
		if (activeFile) {
			this.lastActiveFile = activeFile.path;
		}
		const activeFilePath = activeFile ? activeFile.path : this.lastActiveFile;

		// Show pinned files first if any exist
		if (pinnedFiles.length > 0) {
			const pinnedHeader = list.createEl('h6');
			const iconSpan = pinnedHeader.createSpan({ cls: 'pin-icon-small' });
			setIcon(iconSpan, 'pin');
			pinnedHeader.createSpan({ text: this.plugin.translate('pinned') });
			
			for (const file of pinnedFiles) {
				const fileContainer = list.createDiv({ 
					cls: `recent-note-item ${activeFilePath === file.path ? 'is-active' : ''}`,
					attr: { 'data-path': file.path }
				});
				fileContainer.setAttribute('data-path', file.path);
				fileContainer.setAttribute('data-thumbnail-position', this.plugin.settings.thumbnailPosition);
				fileContainer.setAttribute('data-thumbnails-enabled', this.plugin.settings.showThumbnail.toString());
				fileContainer.tabIndex = 0;

				const itemWrapper = fileContainer.createDiv({
					cls: 'recent-note-item-wrapper'
				});

				// Get date text first
				const now = moment();
				let dateText;
				const noteTime = this.getNoteTime(file);
				if (moment(noteTime).isSame(now, 'day') || moment(noteTime).isSame(now.clone().subtract(1, 'day'), 'day')) {
					dateText = moment(noteTime).format('HH:mm');
				} else if (moment(noteTime).isAfter(now.clone().subtract(7, 'days'))) {
					if (this.plugin.settings.dateFormat === 'RELATIVE') {
						const daysAgo = now.diff(moment(noteTime), 'days');
						dateText = daysAgo === 0 ? this.plugin.translate('today') : 
							   daysAgo === 1 ? this.plugin.translate('yesterday') : 
							   `${daysAgo} ${this.plugin.translate('daysago')}`;
					} else {
						dateText = moment(noteTime).format('dddd');
					}
				} else {
					if (this.plugin.settings.dateFormat === 'RELATIVE') {
						const daysAgo = now.diff(moment(noteTime), 'days');
						dateText = `${daysAgo} ${this.plugin.translate('daysago')}`;
					} else {
						dateText = moment(noteTime).format(this.plugin.settings.dateFormat);
					}
				}

				const isCompact = this.plugin.settings.density === 'compact';
				const showTime = this.plugin.settings.showTime;

		if (this.plugin.settings.showThumbnail) {
			const thumbnail = await this.getThumbnail(file);
			if (this.currentRefreshId !== refreshId) return;
			
			this.renderThumbnail(itemWrapper, thumbnail);
		}

				const contentContainer = itemWrapper.createDiv({
					cls: 'recent-note-content'
				});

			// Handle compact mode differently
			if (isCompact) {
				// Create a header container for title
				const headerContainer = contentContainer.createDiv({
					cls: 'recent-note-header'
				});
				
				// Add title to the header
				headerContainer.createDiv({ 
					text: this.getFileDisplayName(file),
					cls: 'recent-note-title'
				});
				
				// Add date to the right of title in compact mode
				if (showTime) {
					headerContainer.createDiv({
						text: dateText,
						cls: 'recent-note-date-compact'
					});
				}

				// Show folder name if enabled
				if (this.plugin.settings.showFolderName && file.parent && file.parent.path !== '/') {
					const folderEl = contentContainer.createDiv({
						cls: 'recent-note-folder'
					});
					const folderIcon = folderEl.createSpan({ cls: 'recent-note-folder-icon' });
					setIcon(folderIcon, 'folder');
					folderEl.createSpan({ text: file.parent.path });
				}
				
				// Add preview in compact mode if enabled
				if (this.plugin.settings.previewLines > 0) {
						const hasMultipleLines = this.plugin.settings.previewLines > 1;
						const firstLine = await this.getFirstLineOfFile(file);
						const previewContainer = contentContainer.createDiv({
							cls: `recent-note-preview ${hasMultipleLines ? 'has-multiple-lines' : ''}`
						});

						firstLine.split('\n').forEach(line => {
							previewContainer.createDiv({
								text: line,
								cls: 'recent-note-preview-line'
							});
						});
					}
				} else {
					// Original behavior for comfortable mode
					contentContainer.createDiv({
						text: this.getFileDisplayName(file),
						cls: 'recent-note-title'
					});

					// Show folder name if enabled
					if (this.plugin.settings.showFolderName && file.parent && file.parent.path !== '/') {
						const folderEl = fileContainer.createDiv({
							cls: 'recent-note-folder'
						});
						const folderIcon = folderEl.createSpan({ cls: 'recent-note-folder-icon' });
						setIcon(folderIcon, 'folder');
						folderEl.createSpan({ text: file.parent.path });
					}

					const hasMultipleLines = this.plugin.settings.previewLines > 1;
				const infoContainer = contentContainer.createDiv({
						cls: `recent-note-info ${hasMultipleLines ? 'has-multiple-lines' : ''}`
					});

					// Only show preview if previewLines > 0
					if (this.plugin.settings.previewLines > 0) {
						const firstLine = await this.getFirstLineOfFile(file);
						if (this.currentRefreshId !== refreshId) return;
						
						const previewContainer = infoContainer.createDiv({
							cls: `recent-note-preview ${hasMultipleLines ? 'has-multiple-lines' : ''}`
						});

						firstLine.split('\n').forEach(line => {
							previewContainer.createDiv({
								text: line,
								cls: 'recent-note-preview-line'
							});
						});
					}

					// Only show date if showTime is enabled
					if (showTime) {
						infoContainer.createSpan({
							text: dateText,
							cls: this.plugin.settings.previewLines > 0 && hasMultipleLines ? 'recent-note-date recent-note-date-below' : 'recent-note-date'
						});
					}
				}

				this.addFileItemEventListeners(fileContainer, file);
			}
			currentSection = ''; // Reset section for unpinned files
		}
		
		// Show unpinned files grouped by date
		for (const file of unpinnedFiles) {
			const fileDate = moment(this.getNoteTime(file));
			const section = this.getTimeSection(fileDate);
			
			if (section !== currentSection) {
				currentSection = section;
				list.createEl('h6', { text: section });
			}

			const fileContainer = list.createDiv({ 
				cls: `recent-note-item ${activeFilePath === file.path ? 'is-active' : ''}`,
				attr: { 'data-path': file.path }
			});
			fileContainer.setAttribute('data-path', file.path);
			fileContainer.setAttribute('data-thumbnail-position', this.plugin.settings.thumbnailPosition);
			fileContainer.setAttribute('data-thumbnails-enabled', this.plugin.settings.showThumbnail.toString());
			fileContainer.tabIndex = 0;

			const itemWrapper = fileContainer.createDiv({
				cls: 'recent-note-item-wrapper'
			});

			// Get date text first
			const now = moment();
			let dateText;
			const noteTime = this.getNoteTime(file);
			if (moment(noteTime).isSame(now, 'day') || moment(noteTime).isSame(now.clone().subtract(1, 'day'), 'day')) {
				dateText = moment(noteTime).format('HH:mm');
			} else if (moment(noteTime).isAfter(now.clone().subtract(7, 'days'))) {
				if (this.plugin.settings.dateFormat === 'RELATIVE') {
					const daysAgo = now.diff(moment(noteTime), 'days');
					dateText = daysAgo === 0 ? this.plugin.translate('today') : 
						   daysAgo === 1 ? this.plugin.translate('yesterday') : 
						   `${daysAgo} ${this.plugin.translate('daysago')}`;
				} else {
					dateText = moment(noteTime).format('dddd');
				}
			} else {
				if (this.plugin.settings.dateFormat === 'RELATIVE') {
					const daysAgo = now.diff(moment(noteTime), 'days');
					dateText = `${daysAgo} ${this.plugin.translate('daysago')}`;
				} else {
					dateText = moment(noteTime).format(this.plugin.settings.dateFormat);
				}
			}

			const isCompact = this.plugin.settings.density === 'compact';
			const showTime = this.plugin.settings.showTime;

			if (this.plugin.settings.showThumbnail) {
				const thumbnail = await this.getThumbnail(file);
				if (this.currentRefreshId !== refreshId) return;
				
				this.renderThumbnail(itemWrapper, thumbnail);
			}

			const contentContainer = itemWrapper.createDiv({
				cls: 'recent-note-content'
			});

			// Handle compact mode differently
			if (isCompact) {
				// Create a header container for title
				const headerContainer = contentContainer.createDiv({
					cls: 'recent-note-header'
				});

				// Add title to the header
				headerContainer.createDiv({
					text: this.getFileDisplayName(file),
					cls: 'recent-note-title'
				});
				
				// Add date to the header in compact mode
				if (showTime) {
					headerContainer.createDiv({
						text: dateText,
						cls: 'recent-note-date-compact'
					});
				}

				// Show folder name if enabled
				if (this.plugin.settings.showFolderName && file.parent && file.parent.path !== '/') {
					const folderEl = contentContainer.createDiv({
						cls: 'recent-note-folder'
					});
					const folderIcon = folderEl.createSpan({ cls: 'recent-note-folder-icon' });
					setIcon(folderIcon, 'folder');
					folderEl.createSpan({ text: file.parent.path });
				}
				
				// Add preview in compact mode if enabled
				if (this.plugin.settings.previewLines > 0) {
					const hasMultipleLines = this.plugin.settings.previewLines > 1;
					const firstLine = await this.getFirstLineOfFile(file);
					if (this.currentRefreshId !== refreshId) return;
					
					const previewContainer = contentContainer.createDiv({
						cls: `recent-note-preview ${hasMultipleLines ? 'has-multiple-lines' : ''}`
					});

					firstLine.split('\n').forEach(line => {
						previewContainer.createDiv({
							text: line,
							cls: 'recent-note-preview-line'
						});
					});
				}
			} else {
				// Original behavior for comfortable mode
				contentContainer.createDiv({
					text: this.getFileDisplayName(file),
					cls: 'recent-note-title'
				});

				// Show folder name if enabled
				if (this.plugin.settings.showFolderName && file.parent && file.parent.path !== '/') {
					const folderEl = contentContainer.createDiv({
						cls: 'recent-note-folder'
					});
					const folderIcon = folderEl.createSpan({ cls: 'recent-note-folder-icon' });
					setIcon(folderIcon, 'folder');
					folderEl.createSpan({ text: file.parent.path });
				}

				const hasMultipleLines = this.plugin.settings.previewLines > 1;
				const infoContainer = contentContainer.createDiv({
					cls: `recent-note-info ${hasMultipleLines ? 'has-multiple-lines' : ''}`
				});

				// Only show preview if previewLines > 0
				if (this.plugin.settings.previewLines > 0) {
					const firstLine = await this.getFirstLineOfFile(file);
					if (this.currentRefreshId !== refreshId) return;
					
					const previewContainer = infoContainer.createDiv({
						cls: `recent-note-preview ${hasMultipleLines ? 'has-multiple-lines' : ''}`
					});

					firstLine.split('\n').forEach(line => {
						previewContainer.createDiv({
							text: line,
							cls: 'recent-note-preview-line'
						});
					});
				}

				// Only show date if showTime is enabled
				if (showTime) {
					infoContainer.createSpan({
						text: dateText,
						cls: this.plugin.settings.previewLines > 0 && hasMultipleLines ? 'recent-note-date recent-note-date-below' : 'recent-note-date'
					});
				}
			}

			this.addFileItemEventListeners(fileContainer, file);
		}

		this.containerEl.setAttribute('data-recent-notes-density', this.plugin.settings.density);
		this.containerEl.toggleClass('recent-notes-normal-titles', !this.plugin.settings.boldTitles);
		container.empty();
		container.appendChild(list);

		// After all files are rendered, handle scrolling
		if (wasEditedFileMovedToTop && !isTopFilePinned) {
			this.scrollToTodaySection();
		} else {
			container.scrollTop = scrollTop;
		}
		
		// Restore focus if it was on a file item
		if (focusedFilePath) {
			let itemPathToFocus = focusedFilePath;
			
			// If focus was on the previously active file, and the active file has changed,
			// follow the focus to the new active file.
			if (focusedFilePath === oldActiveFilePath && activeFilePath && activeFilePath !== oldActiveFilePath) {
				itemPathToFocus = activeFilePath;
			}

			const itemToFocus = container.querySelector(`.recent-note-item[data-path="${itemPathToFocus.replace(/"/g, '\\"')}"]`) as HTMLElement;
			if (itemToFocus) {
				itemToFocus.focus({ preventScroll: true });
			}
		} else if (activeFilePath && this.containerEl.contains(this.containerEl.doc.activeElement)) {
			// If no specific item was focused but the view had focus, focus the active note
			const itemToFocus = container.querySelector(`.recent-note-item[data-path="${activeFilePath.replace(/"/g, '\\"')}"]`) as HTMLElement;
			if (itemToFocus) {
				itemToFocus.focus({ preventScroll: true });
			}
		}

		// Keep the scroll position when a note is opened. Only keyboard navigation moves the list.
		if (this.pathToRevealAfterRefresh) {
			this.revealNoteInList(container, this.pathToRevealAfterRefresh);
			this.pathToRevealAfterRefresh = null;
		}

		// Reset the last edited file after handling the scroll
		this.lastEditedFile = null;
	}

	private addFileItemEventListeners(fileContainer: HTMLElement, file: TFile) {
		// Track touch to differentiate between tap and long press
		let touchStartTime = 0;
		let isTouchDevice = false;
		let lastTapTime = 0;
		let touchStartY = 0;
		let touchStartX = 0;
		let isScrolling = false;
		
		// Create event handlers at the class level so they persist
		const preventClickHandler = (e: Event) => {
			e.preventDefault();
			e.stopPropagation();
		};
		
		const preventContextHandler = (e: Event) => {
			e.preventDefault();
			e.stopPropagation();
		};
		
		// Helper function to block events after file open
		const blockEventsTemporarily = () => {
			// Remove any existing handlers first
			window.removeEventListener('click', preventClickHandler, true);
			window.removeEventListener('contextmenu', preventContextHandler, true);
			
			// Add the handlers
			window.addEventListener('click', preventClickHandler, true);
			window.addEventListener('contextmenu', preventContextHandler, true);
			
			// Set timeout to remove them after 1 second
			window.setTimeout(() => {
				window.removeEventListener('click', preventClickHandler, true);
				window.removeEventListener('contextmenu', preventContextHandler, true);
			}, 1000);
		};
		
		// Touch start handler for mobile devices
		fileContainer.addEventListener('touchstart', (event: TouchEvent) => {
			// Don't do anything if we recently opened a file
			if (Date.now() - lastTapTime < 1000) {
				return;
			}
			
			isTouchDevice = true;
			touchStartTime = Date.now();
			
			// Store initial touch position to detect scrolling
			if (event.touches.length > 0) {
				touchStartY = event.touches[0].clientY;
				touchStartX = event.touches[0].clientX;
			}
			
			isScrolling = false;
		}, { passive: true });
		
		// Track touch move to detect scrolling
		fileContainer.addEventListener('touchmove', (event: TouchEvent) => {
			// If it's a scroll gesture, mark it as scrolling
			if (event.touches.length > 0) {
				const yDiff = Math.abs(event.touches[0].clientY - touchStartY);
				const xDiff = Math.abs(event.touches[0].clientX - touchStartX);
				
				// If the user has moved more than 10px, it's probably a scroll
				if (yDiff > 10 || xDiff > 10) {
					isScrolling = true;
				}
			}
		}, { passive: true });
		
		// Touch end handler for mobile devices
		fileContainer.addEventListener('touchend', (event: TouchEvent) => {
			// Don't do anything if we recently opened a file
			if (Date.now() - lastTapTime < 1000) {
				return;
			}
			
			// Don't interfere if this was a scrolling gesture
			if (isScrolling) {
				return;
			}
			
			const touchDuration = Date.now() - touchStartTime;
			
			// Only handle as a tap if touch was quick (less than 500ms)
			if (touchDuration < 500) {
				event.preventDefault();
				event.stopPropagation();
				
				void this.openFile(file).then(() => {
					lastTapTime = Date.now(); // Record when we opened the file
					
					// Block all clicks and context menus temporarily
					blockEventsTemporarily();
				});
			} else {
				// This was a long press, show context menu
				event.preventDefault();
				event.stopPropagation();
				
				const touch = event.changedTouches[0];
				const menu = new Menu();
				
				// Add open in new tab option
				menu.addItem((item) => {
					item
						.setIcon('open-elsewhere-glyph')
						.setTitle(this.plugin.translate('openInNewTab'))
						.onClick(async () => {
							await this.openFile(file, false, true);
							
							// Block all clicks and context menus temporarily after opening
							blockEventsTemporarily();
						});
				});
				
				// Add pin/unpin option
				const isPinned = this.plugin.settings.pinnedNotes.includes(file.path);
				menu.addItem((item) => {
					item
						.setIcon(isPinned ? 'pin-off' : 'pin')
						.setTitle(isPinned ? 'Unpin' : 'Pin')
						.onClick(async () => {
							if (isPinned) {
								this.plugin.settings.pinnedNotes = this.plugin.settings.pinnedNotes.filter(path => path !== file.path);
							} else {
								this.plugin.settings.pinnedNotes.push(file.path);
							}
							await this.plugin.saveSettings();
							await this.refreshView();
						});
				});
				
				// Add delete option
				menu.addItem((item) => {
					item
						.setIcon('trash')
						.setTitle('Delete')
						.onClick(async () => {
							const exists = await this.app.vault.adapter.exists(file.path);
							if (!exists) return;
							
							const modal = new DeleteModal(this.app, file.path, async () => {
								await this.app.fileManager.trashFile(file);
								await this.refreshView();
							});
							modal.open();
						});
				});
				
				menu.addSeparator();
				
				// Show standard file menu
				this.app.workspace.trigger('file-menu', menu, file, 'recent-notes-view', null);
				menu.showAtPosition({ x: touch.clientX, y: touch.clientY });
			}
		});

		// Add mousedown for desktop devices
		fileContainer.addEventListener('mousedown', (event: MouseEvent) => {
			// Skip on touch devices - we'll handle with touch events
			if (isTouchDevice) return;
			
			// Handle left click (button 0) and middle click (button 1)
			if (event.button !== 0 && event.button !== 1) return;
			event.preventDefault();
			event.stopPropagation();

			// Middle mouse button click or Ctrl/Meta key pressed to open in new tab
			const openInNewTab = event.button === 1 || event.metaKey || event.ctrlKey;
			void this.openFile(file, false, openInNewTab);
		});

		// Add keydown listener for accessibility
		fileContainer.addEventListener('keydown', (event: KeyboardEvent) => {
			if (event.key === 'Enter') {
				event.preventDefault();
				event.stopPropagation();

				const openInNewTab = event.metaKey || event.ctrlKey;
				void this.openFile(file, false, openInNewTab);
			}
			// } else if (['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home'].includes(event.key)) {
			// 	// If any modifier is pressed, let it bubble to Obsidian's command/hotkey system
			// 	if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) {
			// 		return;
			// 	}
			//
			// 	// Focus-only navigation when no modifiers are pressed
			// 	const items = Array.from(this.containerEl.querySelectorAll('.recent-note-item')) as HTMLElement[];
			// 	const currentIndex = items.indexOf(fileContainer);
			//
			// 	if (event.key === 'ArrowUp') {
			// 		event.preventDefault();
			// 		if (currentIndex > 0) items[currentIndex - 1].focus();
			// 	} else if (event.key === 'ArrowDown') {
			// 		event.preventDefault();
			// 		if (currentIndex < items.length - 1) items[currentIndex + 1].focus();
			// 	} else if (event.key === 'Home') {
			// 		event.preventDefault();
			// 		if (items.length > 0) items[0].focus();
			// 	} else if (event.key === 'PageUp') {
			// 		event.preventDefault();
			// 		const pageSize = this.plugin.settings.pageStepSize || 10;
			// 		const targetIndex = Math.max(0, currentIndex - pageSize);
			// 		if (items[targetIndex]) items[targetIndex].focus();
			// 	} else if (event.key === 'PageDown') {
			// 		event.preventDefault();
			// 		const pageSize = this.plugin.settings.pageStepSize || 10;
			// 		const targetIndex = Math.min(items.length - 1, currentIndex + pageSize);
			// 		if (items[targetIndex]) items[targetIndex].focus();
			// 	}
			// }
		});

		// Add hover preview functionality
		fileContainer.addEventListener('mouseover', (event: MouseEvent) => {
			if (!file?.path) return;

			this.app.workspace.trigger('hover-link', {
				event,
				source: VIEW_TYPE_RECENT_NOTES,
				hoverParent: this.containerEl,
				targetEl: fileContainer,
				linktext: file.path,
			});
		});

		fileContainer.addEventListener('contextmenu', (event: MouseEvent) => {
			// On touch devices, we'll only show context menu on long press,
			// which is handled by the touchend event checking the duration
			if (isTouchDevice || (Date.now() - lastTapTime < 1000)) {
				// Don't prevent default on scrolling - let the browser handle it
				if (!isScrolling) {
					event.preventDefault();
					event.stopPropagation();
				}
				return;
			}
			
			event.preventDefault();
			const menu = new Menu();

			// Add open in new tab option
			menu.addItem((item) => {
				item
					.setIcon('open-elsewhere-glyph')
					.setTitle(this.plugin.translate('openInNewTab'))
					.onClick(async () => {
						await this.openFile(file, false, true);
						
						// Block all clicks and context menus temporarily after opening
						blockEventsTemporarily();
					});
			});

			// Add pin/unpin option
			const isPinned = this.plugin.settings.pinnedNotes.includes(file.path);
			menu.addItem((item) => {
				item
					.setIcon(isPinned ? 'pin-off' : 'pin')
					.setTitle(isPinned ? 'Unpin' : 'Pin')
					.onClick(async () => {
						if (isPinned) {
							this.plugin.settings.pinnedNotes = this.plugin.settings.pinnedNotes.filter(path => path !== file.path);
						} else {
							this.plugin.settings.pinnedNotes.push(file.path);
						}
						await this.plugin.saveSettings();
						await this.refreshView();
					});
			});

			// Add delete option
			menu.addItem((item) => {
				item
					.setIcon('trash')
					.setTitle('Delete')
					.onClick(async () => {
						const exists = await this.app.vault.adapter.exists(file.path);
						if (!exists) return;
						
						const modal = new DeleteModal(this.app, file.path, async () => {
							await this.app.fileManager.trashFile(file);
							await this.refreshView();
						});
						modal.open();
					});
			});

			menu.addSeparator();

			// Show standard file menu
			this.app.workspace.trigger('file-menu', menu, file, 'recent-notes-view', null);
			menu.showAtPosition({ x: event.clientX, y: event.clientY });
		});
	}

	async onOpen() {
		// Clear old cache entries periodically
		this.registerInterval(window.setInterval(() => this.clearOldCache(), this.CACHE_DURATION));
		
		this.containerEl.setAttribute('data-recent-notes-density', this.plugin.settings.density);
		
		await this.refreshView();
		
		// Register all events with the debounced refresh
		this.registerEvent(
			this.app.vault.on('modify', (file) => {
				if (file instanceof TFile) {
					// Clear the cache for the modified file
					this.firstLineCache.delete(file.path);
					this.thumbnailCache.delete(file.path);
					// Track the last edited file
					this.lastEditedFile = file.path;
				}
				const activeFile = this.app.workspace.getActiveFile();
				if (this.shouldRefreshForFile(activeFile)) {
					this.debouncedRefresh();
				}
			})
		);

		// Only refresh on create/delete if it matches our criteria
		this.registerEvent(
			this.app.vault.on('create', (file) => {
				if (file instanceof TFile && this.shouldRefreshForFile(file)) {
					this.debouncedRefresh();
				}
			})
		);

		this.registerEvent(
			this.app.vault.on('delete', (file) => {
				if (file instanceof TFile && this.shouldRefreshForFile(file)) {
					this.debouncedRefresh();
				}
			})
		);

		this.registerEvent(
			this.app.vault.on('rename', (file) => {
				if (file instanceof TFile && this.shouldRefreshForFile(file)) {
					this.debouncedRefresh();
				}
			})
		);

		// Only refresh on leaf change if the active file changed
		this.registerEvent(
			this.app.workspace.on('active-leaf-change', () => {
				const activeFile = this.app.workspace.getActiveFile();
				if (activeFile && this.shouldRefreshForFile(activeFile)) {
					// Always refresh when active file changes to update .is-active class
					this.debouncedRefresh();
				} else {
					// Even if it shouldn't be in the list, refresh to remove .is-active from old file
					this.debouncedRefresh();
				}
			})
		);

		this.registerEvent(
			this.app.workspace.on('file-open', () => {
				this.debouncedRefresh();
			})
		);
	}

	async onClose() {
		if (this.refreshTimeout !== null) {
			window.clearTimeout(this.refreshTimeout);
			this.refreshTimeout = null;
		}

	}

	private getFileDisplayName(file: TFile): string {
		// For non-markdown files, just return the basename
		if (!this.isMarkdownFile(file)) {
			return file.basename;
		}

		// For markdown files, check if there's a title in frontmatter
		const fileMetadata = this.app.metadataCache.getFileCache(file);
		if (fileMetadata && fileMetadata.frontmatter && fileMetadata.frontmatter.title) {
			return fileMetadata.frontmatter.title;
		}

		// For daily notes (YYYY-MM-DD format), append a relative date label
		const dailyNoteDate = moment(file.basename, 'YYYY-MM-DD', true);
		if (dailyNoteDate.isValid()) {
			const label = this.getRelativeDateLabel(dailyNoteDate);
			if (label) {
				return `${file.basename} (${label})`;
			}
		}

		// Default to basename if no title in frontmatter
		return file.basename;
	}

	private getRelativeDateLabel(date: moment.Moment): string {
		const today = moment().startOf('day');
		const diff = date.startOf('day').diff(today, 'days');

		if (diff === 0) return 'today';
		if (diff === -1) return 'yesterday';
		if (diff === 1) return 'tomorrow';

		const dayName = date.format('ddd');
		if (diff >= 2 && diff <= 7) return `next ${dayName}`;
		if (diff >= -7 && diff <= -2) return `last ${dayName}`;

		return dayName;
	}
}

class DeleteModal extends Modal {
	constructor(
		app: App,
		private readonly filename: string,
		private readonly onConfirm: () => Promise<void>
	) {
		super(app);
	}

	onOpen() {
		const { contentEl, titleEl } = this;
		titleEl.setText(translateGlobal(this.app, 'deleteFile'));
		contentEl
			.createEl("p")
			.setText(translateGlobal(this.app, 'areYouSureDelete').replace('{filename}', this.filename));
		const div = contentEl.createDiv({ cls: "modal-button-container" });

		const deleteButton = div.createEl("button", {
			cls: "mod-warning",
			text: translateGlobal(this.app, 'delete'),
		});
		deleteButton.addEventListener("click", () => {
			void this.onConfirm();
			this.close();
		});

		const cancelButton = div.createEl("button", {
			text: translateGlobal(this.app, 'cancel'),
		});
		cancelButton.addEventListener("click", () => {
			this.close();
		});
	}

	onClose() {
		const { contentEl } = this;
		contentEl.empty();
	}
}

export default class RecentNotesPlugin extends Plugin {
	settings: RecentNotesSettings;

	// Look up the view each time, so the plugin keeps no reference to a closed view.
	get view(): RecentNotesView | null {
		const leaf = this.app.workspace.getLeavesOfType(VIEW_TYPE_RECENT_NOTES)[0];
		return leaf?.view instanceof RecentNotesView ? leaf.view : null;
	}

	async onload() {
		await this.loadSettings();

		this.registerView(
			VIEW_TYPE_RECENT_NOTES,
			(leaf) => new RecentNotesView(leaf, this)
		);

		// Trigger Style Settings plugin to parse our settings
		this.app.workspace.trigger('parse-style-settings');

		this.addRibbonIcon('clock-10', this.translate('recentNotes'), () => {
			void this.activateView();
		});

		this.addCommand({
			id: 'show-recent-notes',
			name: this.translate('open'),
			callback: () => {
				void this.activateView();
			},
		});

		// No default hotkeys: they can conflict with editor shortcuts (for example Ctrl+Home).
		// Users can assign hotkeys to these commands in Settings > Hotkeys.
		this.addViewCommand('move-to-previous-recent-note', 'moveToPrevious', view => view.moveToAdjacentNote('up'));
		this.addViewCommand('move-to-next-recent-note', 'moveToNext', view => view.moveToAdjacentNote('down'));
		this.addViewCommand('move-to-previous-page-recent-note', 'moveToPreviousPage', view => view.moveToAdjacentNotePage('up'));
		this.addViewCommand('move-to-next-page-recent-note', 'moveToNextPage', view => view.moveToAdjacentNotePage('down'));
		this.addViewCommand('move-to-start-recent-note', 'moveToStart', view => { void view.moveToStart(); });

		this.addSettingTab(new RecentNotesSettingTab(this.app, this));
	}

	// Register a command that is available only while the Recent Notes view is visible.
	private addViewCommand(id: string, nameKey: string, run: (view: RecentNotesView) => void) {
		this.addCommand({
			id,
			name: this.translate(nameKey),
			checkCallback: (checking: boolean) => {
				const view = this.view;
				if (!view || !view.containerEl.isShown()) return false;
				if (!checking) run(view);
				return true;
			},
		});
	}

	async activateView() {
		const { workspace } = this.app;
		
		let leaf: WorkspaceLeaf | null = workspace.getLeavesOfType(VIEW_TYPE_RECENT_NOTES)[0];
		
		if (!leaf) {
			leaf = workspace.getLeftLeaf(false);
			if (leaf) {
				await leaf.setViewState({
					type: VIEW_TYPE_RECENT_NOTES,
					active: true,
				});
			}
		}
		
		if (leaf) {
			await workspace.revealLeaf(leaf);
			
			// Get the active file to focus it
			const activeFile = this.app.workspace.getActiveFile();
			
			// Focus the active item in the list and the note itself
			window.setTimeout(() => {
				const activeItem = leaf?.view.containerEl.querySelector('.recent-note-item.is-active') as HTMLElement;
				if (activeItem) {
					// We focus the list item first
					activeItem.focus();
					
					// If there is an active file, we use openFile to simulate the 'Enter' logic
					// as requested by the user. This ensures correct navigation state.
					if (activeFile && activeFile.path === activeItem.getAttribute('data-path')) {
						if (leaf?.view instanceof RecentNotesView) {
							void leaf.view.openFile(activeFile, false);
						}
					}
				}
			}, 150);
		}
	}

	async loadSettings() {
		this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData());
	}

	async saveSettings() {
		await this.saveData(this.settings);
	}

	// New translate method using the global translate function
	translate(key: string): string {
		return translateGlobal(this.app, key);
	}
}

type SettingKey = keyof RecentNotesSettings;

// A group of plain control settings. The settings tab uses only this shape, so display() can render it too.
interface ControlSettingGroup extends SettingDefinitionGroup<SettingKey> {
	type: 'group';
	items: SettingDefinitionControl<SettingKey>[];
}

// Settings stored as string arrays and edited as one entry per line.
const LIST_SETTING_KEYS: ReadonlySet<SettingKey> = new Set<SettingKey>(['excludedFolders', 'excludedFiles', 'excludedTags', 'additionalExtensions']);
// Settings that change previews or thumbnails, so their cache must be rebuilt.
const CACHE_SETTING_KEYS: ReadonlySet<SettingKey> = new Set<SettingKey>(['previewLines', 'thumbnailProperty']);
// Settings that do not change what the list shows.
const NO_REFRESH_SETTING_KEYS: ReadonlySet<SettingKey> = new Set<SettingKey>(['pageStepSize']);

const DATE_FORMAT_OPTIONS: Record<string, string> = {
	'RELATIVE': 'X days ago (relative)',
	'DD/MM/YYYY': '19/08/2025',
	'M/D/YY': '8/19/25',
	'D/M/YY': '19/8/25',
	'M/D/YYYY': '8/19/2025',
	'DD.MM.YYYY': '19.08.2025',
	'DD-MM-YYYY': '19-08-2025',
	'YYYY/M/D': '2025/8/19',
	'YYYY.MM.DD': '2025.08.19',
	'YYYY-MM-DD': '2025-08-19',
};

class RecentNotesSettingTab extends PluginSettingTab {
	plugin: RecentNotesPlugin;

	constructor(app: App, plugin: RecentNotesPlugin) {
		super(app, plugin);
		this.plugin = plugin;
	}

	// Obsidian 1.13+ renders these definitions and adds them to the settings search.
	getSettingDefinitions(): ControlSettingGroup[] {
		const t = (key: string) => this.plugin.translate(key);
		const toggle = (key: SettingKey, name: string, desc?: string): SettingDefinitionControl<SettingKey> =>
			({ name, desc, control: { type: 'toggle', key } });

		return [
			{
				type: 'group',
				items: [
					{ name: t('dateFormat'), desc: t('dateFormatDesc'), control: { type: 'dropdown', key: 'dateFormat', options: DATE_FORMAT_OPTIONS } },
					{ name: t('maxNotesToShow'), desc: t('maxNotesToShowDesc'), control: { type: 'number', key: 'maxNotesToShow', placeholder: '100', min: 1, step: 1 } },
					{
						name: t('previewLines'),
						desc: t('previewLinesDesc'),
						control: {
							type: 'dropdown',
							key: 'previewLines',
							options: { '0': t('noPreview'), '1': `1 ${t('line')}`, '2': `2 ${t('lines')}`, '3': `3 ${t('lines')}` },
						},
					},
					toggle('showTime', t('showTime'), t('showTimeDesc')),
					toggle('showFolderName', t('showFolderName'), t('showFolderNameDesc')),
					toggle('boldTitles', t('boldTitles'), t('boldTitlesDesc')),
					{ name: t('density'), desc: t('densityDesc'), control: { type: 'dropdown', key: 'density', options: { comfortable: t('comfortable'), compact: t('compact') } } },
					{
						name: t('pageStepSize'),
						desc: t('pageStepSizeDesc').replace('{previous}', t('moveToPreviousPage')).replace('{next}', t('moveToNextPage')),
						control: { type: 'slider', key: 'pageStepSize', min: 1, max: 50, step: 1 },
					},
					{ name: t('excludedFolders'), desc: t('excludedFoldersDesc'), control: { type: 'textarea', key: 'excludedFolders', placeholder: 'folder1\nfolder2/subfolder' } },
					{ name: t('excludedFiles'), desc: t('excludedFilesDesc'), control: { type: 'textarea', key: 'excludedFiles', placeholder: 'README.md\nfolder/note.md' } },
					{ name: t('excludedTags'), desc: t('excludedTagsDesc'), control: { type: 'textarea', key: 'excludedTags', placeholder: '#archive\n#private' } },
					{ name: t('sortBy'), desc: t('sortByDesc'), control: { type: 'dropdown', key: 'sortBy', options: { modified: t('sortByModified'), created: t('sortByCreated') } } },
					{ name: t('customProperty'), desc: t('customPropertyDesc'), control: { type: 'text', key: 'propertyModified', placeholder: 'modified' } },
				],
			},
			{
				type: 'group',
				heading: t('fileTypes'),
				items: [
					toggle('showMarkdownFiles', t('showMarkdown')),
					toggle('showImageFiles', t('showImages')),
					toggle('showPDFFiles', t('showPDF')),
					toggle('showAudioFiles', t('showAudio')),
					toggle('showVideoFiles', t('showVideo')),
					toggle('showCanvasFiles', t('showCanvas')),
					toggle('showCSVFiles', t('showCSV')),
					toggle('showBaseFiles', t('showBase')),
					{ name: t('additionalExtensions'), desc: t('additionalExtensionsDesc'), control: { type: 'textarea', key: 'additionalExtensions', placeholder: 'html\ntxt' } },
				],
			},
			{
				type: 'group',
				heading: t('thumbnails'),
				items: [
					toggle('showThumbnail', t('showThumbnail'), t('showThumbnailDesc')),
					{ name: t('thumbnailProperty'), desc: t('thumbnailPropertyDesc'), control: { type: 'text', key: 'thumbnailProperty', placeholder: 'image' } },
					{
						name: t('thumbnailPosition'),
						desc: t('thumbnailPositionDesc'),
						control: { type: 'dropdown', key: 'thumbnailPosition', options: { left: t('left'), right: t('right') } },
					},
				],
			},
		];
	}

	getControlValue(key: string): unknown {
		const value = this.plugin.settings[key as SettingKey];
		if (Array.isArray(value)) return value.join('\n');
		if (key === 'previewLines') return String(value);
		return value;
	}

	async setControlValue(key: string, value: unknown): Promise<void> {
		const settingKey = key as SettingKey;
		const parsed = this.parseControlValue(settingKey, value);
		if (parsed === undefined) return; // Invalid input: keep the stored value

		(this.plugin.settings as Record<SettingKey, unknown>)[settingKey] = parsed;
		await this.plugin.saveSettings();

		const view = this.plugin.view;
		if (!view || NO_REFRESH_SETTING_KEYS.has(settingKey)) return;
		if (CACHE_SETTING_KEYS.has(settingKey)) view.clearCache();
		await view.refreshView();
	}

	private parseControlValue(key: SettingKey, value: unknown): unknown {
		if (LIST_SETTING_KEYS.has(key)) {
			return String(value).split('\n').map(entry => entry.trim()).filter(entry => entry.length > 0);
		}
		if (key === 'previewLines' || key === 'maxNotesToShow') {
			const number = typeof value === 'number' ? value : parseInt(String(value), 10);
			const isValid = Number.isInteger(number) && number >= (key === 'previewLines' ? 0 : 1);
			return isValid ? number : undefined;
		}
		return value;
	}

	// Fallback for Obsidian before 1.13, which does not read getSettingDefinitions().
	// It renders the same definitions with the classic Setting API.
	display(): void {
		const { containerEl } = this;
		containerEl.empty();
		for (const group of this.getSettingDefinitions()) {
			if (group.heading) {
				new Setting(containerEl).setName(group.heading).setHeading();
			}
			for (const item of group.items) {
				const setting = new Setting(containerEl).setName(item.name);
				if (item.desc) setting.setDesc(item.desc);
				this.addFallbackControl(setting, item.control);
			}
		}
	}

	private addFallbackControl(setting: Setting, control: SettingControl<SettingKey>): void {
		const value = this.getControlValue(control.key);
		const save = (newValue: unknown) => { void this.setControlValue(control.key, newValue); };

		switch (control.type) {
			case 'toggle':
				setting.addToggle(toggle => toggle.setValue(value === true).onChange(save));
				break;
			case 'dropdown':
				setting.addDropdown(dropdown => dropdown.addOptions(control.options).setValue(String(value)).onChange(save));
				break;
			case 'text':
				setting.addText(text => text.setPlaceholder(control.placeholder ?? '').setValue(String(value ?? '')).onChange(save));
				break;
			case 'textarea':
				setting.addTextArea(text => text.setPlaceholder(control.placeholder ?? '').setValue(String(value ?? '')).onChange(save));
				break;
			case 'number':
				setting.addText(text => {
					text.inputEl.type = 'number';
					if (control.min !== undefined) text.inputEl.min = String(control.min);
					if (control.step !== undefined) text.inputEl.step = String(control.step);
					text.setPlaceholder(control.placeholder ?? '').setValue(String(value ?? '')).onChange(save);
				});
				break;
			case 'slider': {
				let valueEl: HTMLElement | null = null;
				setting.addSlider(slider => slider
					.setLimits(control.min, control.max, control.step)
					.setValue(Number(value))
					.onChange(newValue => {
						valueEl?.setText(String(newValue));
						save(newValue);
					}));
				// Older Obsidian versions do not show the slider value. Show it, unless Obsidian already does.
				if (!setting.controlEl.querySelector('.slider-value')) {
					valueEl = createSpan({ cls: 'recent-notes-slider-value', text: String(value) });
					setting.controlEl.prepend(valueEl);
				}
				break;
			}
		}
	}
}
