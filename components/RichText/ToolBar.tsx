import { INSERT_UNORDERED_LIST_COMMAND } from "@lexical/list";
import { useLexicalComposerContext } from "@lexical/react/LexicalComposerContext";
import { $isEditorIsNestedEditor, mergeRegister } from "@lexical/utils";
import {
    $getSelectionStyleValueForProperty,
    $isAtNodeEnd,
    $patchStyleText,
    $setBlocksType,
} from "@lexical/selection";
import {
  $createParagraphNode,
    $getSelection,
    $isNodeSelection,
    $isRangeSelection,
    CAN_REDO_COMMAND,
    CAN_UNDO_COMMAND,
    ElementNode,
    FORMAT_ELEMENT_COMMAND,
    FORMAT_TEXT_COMMAND,
    LexicalEditor,
    RangeSelection,
    REDO_COMMAND,
    SELECTION_CHANGE_COMMAND,
    TextNode,
    UNDO_COMMAND,
} from "lexical";
import { $createHeadingNode, HeadingTagType } from "@lexical/rich-text";
import { useCallback, useEffect, useRef, useState } from "react";
import * as React from "react";
import { InsertImageButton } from "./ImagePlugin";
// import { Popup } from '@/components/Popup/Popup';
import { useTranslations } from "next-intl";
import {
    AlignCenter,
    AlignJustify,
    AlignLeft,
    AlignRight,
    Baseline,
    Bold,
    FoldVertical,
    Italic,
    Link,
    List,
    PaintBucket,
    Pilcrow,
    Redo,
    Strikethrough,
    Underline,
    Undo,
} from "lucide-react";
import { INSERT_COLLAPSIBLE_COMMAND } from "./SpoilerPlugin";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { DropdownMenuTrigger } from "@radix-ui/react-dropdown-menu";
import ColorPicker from "./ColorPicker";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { $isLinkNode, TOGGLE_LINK_COMMAND } from "@lexical/link";
import { InsertLinkDialog } from "./LinkPlugin";
import { EnabledTools } from "./RichText";
import { InsertGifButton } from "./GifPlugin";
import { InsertEmojiButton } from "./EmojiPlugin";
import { InsertVideoButton } from "./VideoPlugin";
import { Popover, PopoverContent, PopoverTrigger } from "../ui/popover";

const LowPriority = 1;

function Divider() {
    return <div className="divider" />;
}

export function getSelectedNode(
  selection: RangeSelection,
): TextNode | ElementNode {
  const anchor = selection.anchor;
  const focus = selection.focus;
  const anchorNode = selection.anchor.getNode();
  const focusNode = selection.focus.getNode();
  if (anchorNode === focusNode) {
    return anchorNode;
  }
  const isBackward = selection.isBackward();
  if (isBackward) {
    return $isAtNodeEnd(focus) ? anchorNode : focusNode;
  } else {
    return $isAtNodeEnd(anchor) ? anchorNode : focusNode;
  }
}

export default function ToolbarPlugin({ enabledTools }: { enabledTools?: EnabledTools }) {
    const [editor] = useLexicalComposerContext();
    const [activeEditor, setActiveEditor] = useState(editor);
    const toolbarRef = useRef(null);
    const [canUndo, setCanUndo] = useState(false);
    const [canRedo, setCanRedo] = useState(false);
    const [isBold, setIsBold] = useState(false);
    const [isItalic, setIsItalic] = useState(false);
    const [isUnderline, setIsUnderline] = useState(false);
    const [isStrikethrough, setIsStrikethrough] = useState(false);
    const [isImageCaption, setIsImageCaption] = useState(false);
    const [isLink, setIsLink] = useState(false)
    const [linkEditDialogOpen, setLinkEditDialogOpen] = useState(false)
    const [fontSize, setFontSize] = useState(16);
    const [fontColor, setFontColor] = useState("#ffffff");
    const [bgColor, setBgColor] = useState("#ffffffff");
    const t = useTranslations();

    const updateToolbar = useCallback(() => {
        
        const selection = $getSelection();
        if (selection && $isRangeSelection(selection)) {
            const node = getSelectedNode(selection);
            const parent = node.getParent();
            const isLink = $isLinkNode(parent) || $isLinkNode(node);
            setIsLink(isLink)
            
            setFontColor(
                $getSelectionStyleValueForProperty(
                    selection,
                    "color",
                    "#000000"
                )
            );
            setBgColor(
                $getSelectionStyleValueForProperty(
                    selection,
                    "background-color",
                    "#ffffff"
                )
            );
            if ($isRangeSelection(selection)) {
                // Update text format
                setIsBold(selection.hasFormat("bold"));
                setIsItalic(selection.hasFormat("italic"));
                setIsUnderline(selection.hasFormat("underline"));
                setIsStrikethrough(selection.hasFormat("strikethrough"));
                setFontSize(
                    parseInt(
                        $getSelectionStyleValueForProperty(
                            selection,
                            "font-size",
                            "16px"
                        )
                    )
                );
                if (
                    activeEditor !== editor &&
                    $isEditorIsNestedEditor(activeEditor)
                ) {
                    const rootElement = activeEditor.getRootElement();
                    setIsImageCaption(
                        !!rootElement?.parentElement?.classList.contains(
                            "image-caption-container"
                        )
                    );
                } else {
                    setIsImageCaption(false);
                }
            }
        }
    }, [activeEditor, editor]);

    useEffect(() => {
        return mergeRegister(
            editor.registerUpdateListener(({ editorState }) => {
                editorState.read(() => {
                    updateToolbar();
                });
            }),
            editor.registerCommand(
                SELECTION_CHANGE_COMMAND,
                (_payload, newEditor) => {
                    setActiveEditor(newEditor);
                    updateToolbar();
                    return false;
                },
                LowPriority
            ),
            editor.registerCommand(
                CAN_UNDO_COMMAND,
                (payload) => {
                    setCanUndo(payload);
                    return false;
                },
                LowPriority
            ),
            editor.registerCommand(
                CAN_REDO_COMMAND,
                (payload) => {
                    setCanRedo(payload);
                    return false;
                },
                LowPriority
            )
        );
    }, [editor, updateToolbar]);

    const applyStyleText = useCallback(
        (style: Record<string, string>) => {
            activeEditor.update(() => {
                const selection = $getSelection();
                if (selection) {
                    $patchStyleText(selection, style);
                }
            });
        },
        [activeEditor]
    );

    const onFontColorSelect = useCallback(
        (color: string) => {
            applyStyleText({ color: color });
        },
        [applyStyleText]
    );

    const onBgColorSelect = useCallback(
        (color: string) => {
            applyStyleText({ "background-color": color });
        },
        [applyStyleText]
    );

    const formatParagraph = (editor: LexicalEditor) => {
      editor.update(() => {
        const selection = $getSelection();
        $setBlocksType(selection, () => $createParagraphNode());
      });
    }
    
    const formatHeading = (
      editor: LexicalEditor,
      blockType: string,
      headingSize: HeadingTagType,
    ) => {
      if (blockType !== headingSize) {
        editor.update(() => {
          const selection = $getSelection();
          $setBlocksType(selection, () => $createHeadingNode(headingSize));
        });
      }
    };

    return (
        <div className="flex flex-row gap-2 overflow-x-auto" ref={toolbarRef}>
            {enabledTools?.undo !== false && <button
                disabled={!canUndo}
                onClick={() => {
                    editor.dispatchCommand(UNDO_COMMAND, undefined);
                }}
                className="p-2 m-0 hover:bg-white/10"
                aria-label={t("Components.RichText.Toolbar.undo")}
                title={t("Components.RichText.Toolbar.undo")}
                type="button"
            >
                <Undo className="w-4 h-4" />
            </button>
            }
            {enabledTools?.redo !== false && <button
                disabled={!canRedo}
                onClick={() => {
                    editor.dispatchCommand(REDO_COMMAND, undefined);
                }}
                className="p-2 m-0 hover:bg-white/10"
                aria-label={t("Components.RichText.Toolbar.redo")}
                title={t("Components.RichText.Toolbar.redo")}
                type="button"
            >
                <Redo className="w-4 h-4" />
            </button>
            }
            {enabledTools?.undo !== false && enabledTools?.redo !== false && <Divider />}
            {enabledTools?.bold !== false && <button
                onClick={() => {
                    editor.dispatchCommand(FORMAT_TEXT_COMMAND, "bold");
                }}
                className={
                    "p-2 m-0 hover:bg-white/10" + (isBold ? "bg-white/10" : "")
                }
                aria-label={t("Components.RichText.Toolbar.bold")}
                title={t("Components.RichText.Toolbar.bold")}
                type="button"
            >
                <Bold className="w-4 h-4" />
            </button>
            }
            {enabledTools?.italic !== false && <button
                onClick={() => {
                    editor.dispatchCommand(FORMAT_TEXT_COMMAND, "italic");
                }}
                className={
                    "p-2 m-0 hover:bg-white/10" +
                    (isItalic ? "bg-white/10" : "")
                }
                aria-label={t("Components.RichText.Toolbar.italic")}
                title={t("Components.RichText.Toolbar.italic")}
                type="button"
            >
                <Italic className="w-4 h-4" />
            </button>
            }
        {enabledTools?.underline !== false && <button
                onClick={() => {
                    editor.dispatchCommand(FORMAT_TEXT_COMMAND, "underline");
                }}
                className={
                    "p-2 m-0 hover:bg-white/10" +
                    (isUnderline ? "bg-white/10" : "")
                }
                aria-label={t("Components.RichText.Toolbar.underline")}
                title={t("Components.RichText.Toolbar.underline")}
                type="button"
            >
                <Underline className="w-4 h-4" />
            </button>
            }
            {enabledTools?.strikethrough !== false && <button
                onClick={() => {
                    editor.dispatchCommand(
                        FORMAT_TEXT_COMMAND,
                        "strikethrough"
                    );
                }}
                className={
                    "p-2 m-0 hover:bg-white/10" +
                    (isStrikethrough ? "bg-white/10" : "")
                }
                aria-label={t("Components.RichText.Toolbar.strikethrough")}
                title={t("Components.RichText.Toolbar.strikethrough")}
                type="button"
            >
                <Strikethrough className="w-4 h-4" />
            </button>
            }
            {enabledTools?.list !== false && <button
                onClick={() => {
                    editor.dispatchCommand(
                        INSERT_UNORDERED_LIST_COMMAND,
                        undefined
                    );
                }}
                className={"p-2 m-0 hover:bg-white/10"}
                aria-label={t("Components.RichText.Toolbar.bullet_list")}
                title={t("Components.RichText.Toolbar.bullet_list")}
                type="button"
            >
                <List className="w-4 h-4" />
            </button>
            }
            {enabledTools?.bold !== false && enabledTools?.italic !== false && enabledTools?.underline !== false && enabledTools?.strikethrough !== false && enabledTools?.list !== false && <Divider />}
            {enabledTools?.style !== false && <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className={"p-2 m-0 hover:bg-white/10"} type="button" aria-label={t("Components.RichText.Toolbar.paragraph")} title={t("Components.RichText.Toolbar.paragraph")}>
                  <Pilcrow className="w-4 h-4" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent>
                <div className="border-2 border-white/15 p-1">
                  <DropdownMenuItem className="cursor-pointer" onSelect={() => formatParagraph(editor)}>{t('Components.RichText.paragraph')}</DropdownMenuItem>
                  <DropdownMenuItem className="cursor-pointer" onSelect={() => formatHeading(editor, "", "h1")}>{t('Components.RichText.heading', {level: 1})}</DropdownMenuItem>
                  <DropdownMenuItem className="cursor-pointer" onSelect={() => formatHeading(editor, "", "h2")}>{t('Components.RichText.heading', {level: 2})}</DropdownMenuItem>
                  <DropdownMenuItem className="cursor-pointer" onSelect={() => formatHeading(editor, "", "h3")}>{t('Components.RichText.heading', {level: 3})}</DropdownMenuItem>
                </div>
              </DropdownMenuContent>
            </DropdownMenu>
            }
            {enabledTools?.color !== false && <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className={"p-2 m-0 hover:bg-white/10"} type="button" aria-label={t("Components.RichText.Toolbar.font_color")} title={t("Components.RichText.Toolbar.font_color")}>
                  <Baseline className="w-4 h-4" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent>
                <div className="border-2 border-white/15 p-1">
                  <ColorPicker
                    color={fontColor}
                    onChange={onFontColorSelect}
                  />
                </div>
              </DropdownMenuContent>
            </DropdownMenu>
            }
            {enabledTools?.fill !== false && <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className={"p-2 m-0 hover:bg-white/10"} type="button" aria-label={t("Components.RichText.Toolbar.background_color")} title={t("Components.RichText.Toolbar.background_color")}>
                  <PaintBucket className="w-4 h-4" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent>
                <div className="border-2 border-white/15 p-1">
                  <ColorPicker
                    color={bgColor}
                    onChange={onBgColorSelect}
                  />
                </div>
              </DropdownMenuContent>
            </DropdownMenu>
            }
            {enabledTools?.style !== false && enabledTools?.color !== false && enabledTools?.fill !== false && <Divider />}
            {enabledTools?.align !== false && <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className="p-2 m-0 hover:bg-white/10" type="button" aria-label={t("Components.RichText.Toolbar.align")} title={t("Components.RichText.Toolbar.align")}>
                  <AlignLeft className="w-4 h-4" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent>
                <DropdownMenuItem className="cursor-pointer" onSelect={() => editor.dispatchCommand(FORMAT_ELEMENT_COMMAND, "left")}>{t('Components.RichText.Toolbar.left_align')}</DropdownMenuItem>
                <DropdownMenuItem className="cursor-pointer" onSelect={() => editor.dispatchCommand(FORMAT_ELEMENT_COMMAND, "center")}>{t('Components.RichText.Toolbar.center_align')}</DropdownMenuItem>
                <DropdownMenuItem className="cursor-pointer" onSelect={() => editor.dispatchCommand(FORMAT_ELEMENT_COMMAND, "right")}>{t('Components.RichText.Toolbar.right_align')}</DropdownMenuItem>
                <DropdownMenuItem className="cursor-pointer" onSelect={() => editor.dispatchCommand(FORMAT_ELEMENT_COMMAND, "justify")}>{t('Components.RichText.Toolbar.justify_align')}</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
            }
            {enabledTools?.link !== false && <Dialog open={linkEditDialogOpen} onOpenChange={setLinkEditDialogOpen}>
                <DialogTrigger asChild>
                    <button className="p-2 m-0 hover:bg-white/10" type="button" aria-label={t("Components.RichText.Toolbar.link")} title={t("Components.RichText.Toolbar.link")} onClick={() => {
                        if(isLink) {
                            activeEditor.dispatchCommand(TOGGLE_LINK_COMMAND, null)
                        }
                    }}>
                        <Link className="w-4 h-4"/>
                    </button>
                </DialogTrigger>
                <DialogContent className="py-4">
                    <DialogHeader>
                        <DialogTitle>Edit Link</DialogTitle>
                    </DialogHeader>
                    <InsertLinkDialog activeEditor={editor} setLinkEditDialogOpen={setLinkEditDialogOpen}/>
                </DialogContent>
            </Dialog>
            }
            {enabledTools?.image !== false && <InsertImageButton activeEditor={editor} />}
            {enabledTools?.gif !== false && <InsertGifButton activeEditor={editor} />}
            {enabledTools?.video !== false && <InsertVideoButton activeEditor={editor} />}
            {enabledTools?.emoji !== false && <InsertEmojiButton activeEditor={editor} />}
            {enabledTools?.spoiler !== false && <button
                onClick={() => {
                    editor.dispatchCommand(
                        INSERT_COLLAPSIBLE_COMMAND,
                        undefined
                    );
                }}
                aria-label={t("Components.RichText.Toolbar.spoiler")}
                title={t("Components.RichText.Toolbar.spoiler")}
                className="p-2 m-0 hover:bg-white/10"
                type="button"
            >
                <FoldVertical className="w-4 h-4" />
            </button>
            }
        </div>
    );
}
