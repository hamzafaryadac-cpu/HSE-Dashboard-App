import JSZip from 'jszip';

export interface ChartSeriesSpec {
  name: string;
  catFormula: string;
  valFormula: string;
  colorHex: string; // e.g. '1F2A44', '595959', '8C8C8C'
  dashed?: boolean;
}

export interface ChartAnchorSpec {
  fromCol: number; // 0-indexed
  fromRow: number; // 0-indexed
  toCol: number;   // 0-indexed
  toRow: number;   // 0-indexed
}

export interface NativeChartSpec {
  sheetName: string;
  title: string;
  type: 'line' | 'col' | 'stackedCol' | 'bar';
  xAxisTitle: string;
  yAxisTitle: string;
  showDataLabels?: boolean;
  showLegend?: boolean;
  numFormat?: string;
  series: ChartSeriesSpec[];
  anchor: ChartAnchorSpec;
}

export interface SparklineSpec {
  dataRange: string; // e.g. 'KPI_Summary!L6:W6'
  sqref: string;     // e.g. 'K6'
}

const CHART_SERIES_COLORS = ['1F2A44', '595959', '8C8C8C', 'BFBFBF', '334155'];

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function buildChartXml(spec: NativeChartSpec, chartIndex: number): string {
  const showLegend = spec.showLegend ?? spec.series.length > 1;
  const showLabels = spec.showDataLabels ?? false;
  const catAxId = 1000 + chartIndex * 10 + 1;
  const valAxId = 1000 + chartIndex * 10 + 2;
  const numFmt = spec.numFormat || 'General';

  const seriesXml = spec.series
    .map((s, idx) => {
      const color = s.colorHex || CHART_SERIES_COLORS[idx % CHART_SERIES_COLORS.length];
      if (spec.type === 'line') {
        return `<c:ser>
          <c:idx val="${idx}"/>
          <c:order val="${idx}"/>
          <c:tx><c:v>${escapeXml(s.name)}</c:v></c:tx>
          <c:spPr>
            <a:ln w="25400" cap="flat">
              <a:solidFill><a:srgbClr val="${color}"/></a:solidFill>
              ${s.dashed ? '<a:prstDash val="dash"/>' : '<a:prstDash val="solid"/>'}
            </a:ln>
          </c:spPr>
          <c:marker>
            <c:symbol val="${s.dashed ? 'none' : 'circle'}"/>
            <c:size val="4"/>
            ${
              s.dashed
                ? ''
                : `<c:spPr><a:solidFill><a:srgbClr val="${color}"/></a:solidFill><a:ln w="9525"><a:solidFill><a:srgbClr val="${color}"/></a:solidFill></a:ln></c:spPr>`
            }
          </c:marker>
          <c:cat><c:numRef><c:f>${escapeXml(s.catFormula)}</c:f></c:numRef></c:cat>
          <c:val><c:numRef><c:f>${escapeXml(s.valFormula)}</c:f></c:numRef></c:val>
          <c:smooth val="0"/>
        </c:ser>`;
      }

      return `<c:ser>
        <c:idx val="${idx}"/>
        <c:order val="${idx}"/>
        <c:tx><c:v>${escapeXml(s.name)}</c:v></c:tx>
        <c:spPr>
          <a:solidFill><a:srgbClr val="${color}"/></a:solidFill>
          <a:ln><a:noFill/></a:ln>
        </c:spPr>
        <c:invertIfNegative val="0"/>
        <c:cat><c:numRef><c:f>${escapeXml(s.catFormula)}</c:f></c:numRef></c:cat>
        <c:val><c:numRef><c:f>${escapeXml(s.valFormula)}</c:f></c:numRef></c:val>
      </c:ser>`;
    })
    .join('\n');

  const dLblsXml = `<c:dLbls>
    <c:showLegendKey val="0"/>
    <c:showVal val="${showLabels ? '1' : '0'}"/>
    <c:showCatName val="0"/>
    <c:showSerName val="0"/>
    <c:showPercent val="0"/>
    <c:showBubbleSize val="0"/>
  </c:dLbls>`;

  let plotTypeXml = '';
  if (spec.type === 'line') {
    plotTypeXml = `<c:lineChart>
      <c:grouping val="standard"/>
      <c:varyColors val="0"/>
      ${seriesXml}
      ${dLblsXml}
      <c:marker val="1"/>
      <c:smooth val="0"/>
      <c:axId val="${catAxId}"/>
      <c:axId val="${valAxId}"/>
    </c:lineChart>`;
  } else {
    const barDir = spec.type === 'bar' ? 'bar' : 'col';
    const grouping = spec.type === 'stackedCol' ? 'stacked' : 'clustered';
    const overlap = spec.type === 'stackedCol' ? '<c:overlap val="100"/>' : '<c:overlap val="-15"/>';
    plotTypeXml = `<c:barChart>
      <c:barDir val="${barDir}"/>
      <c:grouping val="${grouping}"/>
      <c:varyColors val="0"/>
      ${seriesXml}
      ${dLblsXml}
      <c:gapWidth val="85"/>
      ${overlap}
      <c:axId val="${catAxId}"/>
      <c:axId val="${valAxId}"/>
    </c:barChart>`;
  }

  const isHorizontalBar = spec.type === 'bar';
  const catAxPos = isHorizontalBar ? 'l' : 'b';
  const valAxPos = isHorizontalBar ? 'b' : 'l';

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<c:chartSpace xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <c:date1904 val="0"/>
  <c:lang val="en-US"/>
  <c:roundedCorners val="0"/>
  <c:chart>
    <c:title>
      <c:tx>
        <c:rich>
          <a:bodyPr/>
          <a:lstStyle/>
          <a:p>
            <a:pPr><a:defRPr sz="1100" b="1"><a:solidFill><a:srgbClr val="1F2A44"/></a:solidFill><a:latin typeface="Calibri"/></a:defRPr></a:pPr>
            <a:r><a:rPr lang="en-US" sz="1100" b="1"><a:solidFill><a:srgbClr val="1F2A44"/></a:solidFill><a:latin typeface="Calibri"/></a:rPr><a:t>${escapeXml(spec.title)}</a:t></a:r>
          </a:p>
        </c:rich>
      </c:tx>
      <c:overlay val="0"/>
    </c:title>
    <c:autoTitleDeleted val="0"/>
    <c:plotArea>
      <c:layout/>
      ${plotTypeXml}
      <c:catAx>
        <c:axId val="${catAxId}"/>
        <c:scaling><c:orientation val="${isHorizontalBar ? 'maxMin' : 'minMax'}"/></c:scaling>
        <c:delete val="0"/>
        <c:axPos val="${catAxPos}"/>
        <c:title>
          <c:tx><c:rich><a:bodyPr/><a:lstStyle/><a:p><a:pPr><a:defRPr sz="850" b="0"><a:solidFill><a:srgbClr val="4D4D4D"/></a:solidFill><a:latin typeface="Calibri"/></a:defRPr></a:pPr><a:r><a:rPr lang="en-US" sz="850"><a:solidFill><a:srgbClr val="4D4D4D"/></a:solidFill><a:latin typeface="Calibri"/></a:rPr><a:t>${escapeXml(spec.xAxisTitle)}</a:t></a:r></a:p></c:rich></c:tx>
          <c:overlay val="0"/>
        </c:title>
        <c:majorTickMark val="none"/>
        <c:minorTickMark val="none"/>
        <c:tickLblPos val="nextTo"/>
        <c:spPr><a:ln w="9525"><a:solidFill><a:srgbClr val="BFBFBF"/></a:solidFill></a:ln></c:spPr>
        <c:txPr><a:bodyPr/><a:lstStyle/><a:p><a:pPr><a:defRPr sz="850"><a:solidFill><a:srgbClr val="333333"/></a:solidFill><a:latin typeface="Calibri"/></a:defRPr></a:pPr><a:endParaRPr lang="en-US"/></a:p></c:txPr>
        <c:crossAx val="${valAxId}"/>
        <c:crosses val="autoZero"/>
        <c:auto val="1"/>
        <c:lblAlgn val="ctr"/>
        <c:lblOffset val="100"/>
      </c:catAx>
      <c:valAx>
        <c:axId val="${valAxId}"/>
        <c:scaling><c:orientation val="minMax"/></c:scaling>
        <c:delete val="0"/>
        <c:axPos val="${valAxPos}"/>
        <c:majorGridlines>
          <c:spPr><a:ln w="6350"><a:solidFill><a:srgbClr val="E6E6E6"/></a:solidFill></a:ln></c:spPr>
        </c:majorGridlines>
        <c:title>
          <c:tx><c:rich><a:bodyPr/><a:lstStyle/><a:p><a:pPr><a:defRPr sz="850" b="0"><a:solidFill><a:srgbClr val="4D4D4D"/></a:solidFill><a:latin typeface="Calibri"/></a:defRPr></a:pPr><a:r><a:rPr lang="en-US" sz="850"><a:solidFill><a:srgbClr val="4D4D4D"/></a:solidFill><a:latin typeface="Calibri"/></a:rPr><a:t>${escapeXml(spec.yAxisTitle)}</a:t></a:r></a:p></c:rich></c:tx>
          <c:overlay val="0"/>
        </c:title>
        <c:numFmt formatCode="${escapeXml(numFmt)}" sourceLinked="0"/>
        <c:majorTickMark val="none"/>
        <c:minorTickMark val="none"/>
        <c:tickLblPos val="nextTo"/>
        <c:spPr><a:ln><a:noFill/></a:ln></c:spPr>
        <c:txPr><a:bodyPr/><a:lstStyle/><a:p><a:pPr><a:defRPr sz="850"><a:solidFill><a:srgbClr val="333333"/></a:solidFill><a:latin typeface="Calibri"/></a:defRPr></a:pPr><a:endParaRPr lang="en-US"/></a:p></c:txPr>
        <c:crossAx val="${catAxId}"/>
        <c:crosses val="autoZero"/>
        <c:crossBetween val="between"/>
      </c:valAx>
      <c:spPr><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill><a:ln><a:noFill/></a:ln></c:spPr>
    </c:plotArea>
    ${
      showLegend
        ? `<c:legend><c:legendPos val="b"/><c:overlay val="0"/><c:txPr><a:bodyPr/><a:lstStyle/><a:p><a:pPr><a:defRPr sz="850"><a:solidFill><a:srgbClr val="333333"/></a:solidFill><a:latin typeface="Calibri"/></a:defRPr></a:pPr><a:endParaRPr lang="en-US"/></a:p></c:txPr></c:legend>`
        : ''
    }
    <c:plotVisOnly val="1"/>
    <c:dispBlanksAs val="gap"/>
  </c:chart>
  <c:spPr>
    <a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill>
    <a:ln w="9525"><a:solidFill><a:srgbClr val="D9D9D9"/></a:solidFill></a:ln>
  </c:spPr>
</c:chartSpace>`;
}

function buildDrawingXml(
  charts: { chartRelId: string; title: string; anchor: ChartAnchorSpec }[]
): string {
  const anchorsXml = charts
    .map((ch, idx) => {
      const id = idx + 2;
      return `<xdr:twoCellAnchor>
        <xdr:from>
          <xdr:col>${ch.anchor.fromCol}</xdr:col>
          <xdr:colOff>50000</xdr:colOff>
          <xdr:row>${ch.anchor.fromRow}</xdr:row>
          <xdr:rowOff>40000</xdr:rowOff>
        </xdr:from>
        <xdr:to>
          <xdr:col>${ch.anchor.toCol}</xdr:col>
          <xdr:colOff>-50000</xdr:colOff>
          <xdr:row>${ch.anchor.toRow}</xdr:row>
          <xdr:rowOff>-40000</xdr:rowOff>
        </xdr:to>
        <xdr:graphicFrame macro="">
          <xdr:nvGraphicFramePr>
            <xdr:cNvPr id="${id}" name="${escapeXml(ch.title)}"/>
            <xdr:cNvGraphicFramePr/>
          </xdr:nvGraphicFramePr>
          <xdr:xfrm>
            <a:off x="0" y="0"/>
            <a:ext cx="0" cy="0"/>
          </xdr:xfrm>
          <a:graphic>
            <a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/chart">
              <c:chart xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" r:id="${ch.chartRelId}"/>
            </a:graphicData>
          </a:graphic>
        </xdr:graphicFrame>
        <xdr:clientData/>
      </xdr:twoCellAnchor>`;
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">
  ${anchorsXml}
</xdr:wsDr>`;
}

function buildDrawingRelsXml(charts: { chartRelId: string; chartPath: string }[]): string {
  const rels = charts
    .map(
      (ch) =>
        `<Relationship Id="${ch.chartRelId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/chart" Target="../charts/${ch.chartPath}"/>`
    )
    .join('\n  ');

  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  ${rels}
</Relationships>`;
}

function buildSparklineExtLstXml(sparklines: SparklineSpec[]): string {
  const items = sparklines
    .map(
      (sp) =>
        `<x14:sparkline><xm:f>${escapeXml(sp.dataRange)}</xm:f><xm:sqref>${escapeXml(sp.sqref)}</xm:sqref></x14:sparkline>`
    )
    .join('');

  return `<extLst>
  <ext uri="{05C60535-1F16-4fd2-B633-F4F36F0B64E0}" xmlns:x14="http://schemas.microsoft.com/office/spreadsheetml/2009/9/main">
    <x14:sparklineGroups xmlns:xm="http://schemas.microsoft.com/office/excel/2006/main">
      <x14:sparklineGroup displayEmptyCellsAs="gap" lineWeight="1.25">
        <x14:colorSeries rgb="FF1F2A44"/>
        <x14:colorNegative rgb="FF1F2A44"/>
        <x14:colorAxis rgb="FF808080"/>
        <x14:colorMarkers rgb="FF1F2A44"/>
        <x14:colorFirst rgb="FF1F2A44"/>
        <x14:colorLast rgb="FF1F2A44"/>
        <x14:colorHigh rgb="FF1F2A44"/>
        <x14:colorLow rgb="FF1F2A44"/>
        <x14:sparklines>${items}</x14:sparklines>
      </x14:sparklineGroup>
    </x14:sparklineGroups>
  </ext>
</extLst>`;
}

export async function injectNativeChartsAndSparklines(
  xlsxBuffer: Buffer | Uint8Array,
  charts: NativeChartSpec[],
  sparklineSheetName: string,
  sparklines: SparklineSpec[]
): Promise<Buffer> {
  const zip = await JSZip.loadAsync(xlsxBuffer);

  // 1. Map sheet name -> sheet target file (e.g. xl/worksheets/sheet2.xml)
  const workbookXml = await zip.file('xl/workbook.xml')!.async('string');
  const workbookRelsXml = await zip.file('xl/_rels/workbook.xml.rels')!.async('string');

  const sheetRidMap = new Map<string, string>();
  const sheetRegex = /<sheet\s+[^>]*name="([^"]+)"[^>]*r:id="([^"]+)"[^>]*\/?>/g;
  let m: RegExpExecArray | null;
  while ((m = sheetRegex.exec(workbookXml)) !== null) {
    sheetRidMap.set(m[1], m[2]);
  }

  const ridTargetMap = new Map<string, string>();
  const relRegex = /<Relationship\s+[^>]*Id="([^"]+)"[^>]*Target="([^"]+)"[^>]*\/?>/g;
  while ((m = relRegex.exec(workbookRelsXml)) !== null) {
    ridTargetMap.set(m[1], m[2].replace(/^\//, ''));
  }

  const getSheetFilePath = (sheetName: string): string => {
    const rid = sheetRidMap.get(sheetName);
    if (!rid) throw new Error(`Sheet "${sheetName}" not found in workbook.xml`);
    const target = ridTargetMap.get(rid);
    if (!target) throw new Error(`Target for rId "${rid}" not found in workbook.xml.rels`);
    return target.startsWith('xl/') ? target : `xl/${target}`;
  };

  // 2. Group charts by sheet
  const chartsBySheet = new Map<string, NativeChartSpec[]>();
  for (const ch of charts) {
    const list = chartsBySheet.get(ch.sheetName) || [];
    list.push(ch);
    chartsBySheet.set(ch.sheetName, list);
  }

  const addedContentTypes: { partName: string; contentType: string }[] = [];
  let globalChartIdx = 1;
  let globalDrawingIdx = 1;

  for (const [sheetName, sheetCharts] of chartsBySheet.entries()) {
    const sheetPath = getSheetFilePath(sheetName);
    const sheetFileName = sheetPath.split('/').pop()!;
    const sheetRelsPath = `xl/worksheets/_rels/${sheetFileName}.rels`;

    const drawingFileName = `drawing${globalDrawingIdx}.xml`;
    const drawingPath = `xl/drawings/${drawingFileName}`;
    const drawingRelsPath = `xl/drawings/_rels/${drawingFileName}.rels`;
    globalDrawingIdx++;

    const drawingEntries: {
      chartRelId: string;
      chartPath: string;
      title: string;
      anchor: ChartAnchorSpec;
    }[] = [];

    for (let i = 0; i < sheetCharts.length; i++) {
      const ch = sheetCharts[i];
      const chartFileName = `chart${globalChartIdx}.xml`;
      const chartPath = `xl/charts/${chartFileName}`;
      const chartXml = buildChartXml(ch, globalChartIdx);
      zip.file(chartPath, chartXml);
      addedContentTypes.push({
        partName: `/${chartPath}`,
        contentType: 'application/vnd.openxmlformats-officedocument.drawingml.chart+xml',
      });
      drawingEntries.push({
        chartRelId: `rId${i + 1}`,
        chartPath: chartFileName,
        title: ch.title,
        anchor: ch.anchor,
      });
      globalChartIdx++;
    }

    zip.file(drawingPath, buildDrawingXml(drawingEntries));
    zip.file(drawingRelsPath, buildDrawingRelsXml(drawingEntries));
    addedContentTypes.push({
      partName: `/${drawingPath}`,
      contentType: 'application/vnd.openxmlformats-officedocument.drawing+xml',
    });

    // Update or create sheet rels
    let sheetRelsXml = zip.file(sheetRelsPath)
      ? await zip.file(sheetRelsPath)!.async('string')
      : '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"></Relationships>';

    const drawingRelId = 'rIdChartDrawing';
    sheetRelsXml = sheetRelsXml.replace(
      '</Relationships>',
      `<Relationship Id="${drawingRelId}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing" Target="../drawings/${drawingFileName}"/></Relationships>`
    );
    zip.file(sheetRelsPath, sheetRelsXml);

    // Insert <drawing r:id="rIdChartDrawing"/> into worksheet XML in valid schema order
    let sheetXml = await zip.file(sheetPath)!.async('string');
    if (!sheetXml.includes('xmlns:r=')) {
      sheetXml = sheetXml.replace(
        '<worksheet ',
        '<worksheet xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" '
      );
    }
    const drawingTag = `<drawing r:id="${drawingRelId}"/>`;
    if (sheetXml.includes('<tableParts')) {
      sheetXml = sheetXml.replace('<tableParts', `${drawingTag}<tableParts`);
    } else if (sheetXml.includes('<extLst')) {
      sheetXml = sheetXml.replace('<extLst', `${drawingTag}<extLst`);
    } else {
      sheetXml = sheetXml.replace('</worksheet>', `${drawingTag}</worksheet>`);
    }
    zip.file(sheetPath, sheetXml);
  }

  // 3. Inject Sparklines into KPI_Summary
  if (sparklines.length > 0) {
    const spSheetPath = getSheetFilePath(sparklineSheetName);
    let spSheetXml = await zip.file(spSheetPath)!.async('string');
    const extLstXml = buildSparklineExtLstXml(sparklines);
    if (spSheetXml.includes('</extLst>')) {
      const innerExt = extLstXml.replace('<extLst>', '').replace('</extLst>', '');
      spSheetXml = spSheetXml.replace('</extLst>', `${innerExt}</extLst>`);
    } else {
      spSheetXml = spSheetXml.replace('</worksheet>', `${extLstXml}</worksheet>`);
    }
    zip.file(spSheetPath, spSheetXml);
  }

  // 4. Register new chart & drawing parts in [Content_Types].xml
  let contentTypesXml = await zip.file('[Content_Types].xml')!.async('string');
  const overrides = addedContentTypes
    .map(
      (ct) => `<Override PartName="${ct.partName}" ContentType="${ct.contentType}"/>`
    )
    .join('');
  contentTypesXml = contentTypesXml.replace('</Types>', `${overrides}</Types>`);
  zip.file('[Content_Types].xml', contentTypesXml);

  return zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
}
