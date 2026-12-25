import { TileLayer, _Tileset2D as Tileset2D } from "@deck.gl/geo-layers";
import { GeoJsonLayer } from "@deck.gl/layers";
import { ClipExtension, type ClipExtensionProps } from "@deck.gl/extensions";
import type { BuildingProperties, BuildingTile } from "@/lib/buildings/types";
import type { BuildingSource } from "@/lib/buildings/vworld";
import { buildingCoverage } from "@/lib/buildings/tiles";

/** Fixed-zoom tiles have no fallback parents: cancel every offscreen request immediately. */
export class BuildingTileset extends Tileset2D {
  override update(...args: Parameters<Tileset2D["update"]>): number {
    const frame = super.update(...args);
    for (const tile of this.tiles) {
      if (!tile.isSelected && tile.isLoading) tile.abort();
    }
    return frame;
  }
}

const extensions = [new ClipExtension()];
export function makeBuildingLayer(options: {
  mobile: boolean; issueActive: boolean; retry: number;
  /** Incheon dark mode: lighter blue-gray buildings that stay visible on the dark basemap. */
  dark?: boolean;
  source: BuildingSource;
  onStatus: (id: string, error: boolean, fetchedAt?: string) => void;
}) {
  const coverage = buildingCoverage();
  if (!coverage) throw new Error("Buildings unavailable for active profile");
  const room = { tiles: options.mobile ? 32 : 64, bytes: (options.mobile ? 24 : 64) * 1024 * 1024 };
  return new TileLayer<BuildingTile>({
    id: `buildings-${options.retry}`,
    TilesetClass: BuildingTileset,
    minZoom: 16, maxZoom: 16, tileSize: 512, extent: coverage.extent,
    visibleMinZoom: options.mobile ? 16 : 15.5,
    maxRequests: options.mobile ? 2 : 4,
    maxCacheSize: room.tiles,
    maxCacheByteSize: room.bytes,
    refinementStrategy: "no-overlap",
    pickable: false,
    // Rebuild only the sublayers when the issue overlay changes; retain tile data.
    updateTriggers: { getFillColor: [options.issueActive, options.dark], getLineColor: options.dark },
    getTileData: async ({ index, signal, id }) => {
      try {
        const tile = await options.source(index.x, index.y, room, signal);
        if (!signal?.aborted) options.onStatus(id, false, tile.metadata.fetchedAt);
        return tile;
      } catch (error) {
        if (!signal?.aborted) options.onStatus(id, true);
        throw error;
      }
    },
    onTileError: () => {},
    onTileUnload: (tile) => options.onStatus(tile.id, false),
    renderSubLayers: (props) => {
      if (!props.data) return null;
      const [[west, south], [east, north]] = props.tile.boundingBox;
      const common = {
        ...props, data: props.data, pickable: false,
        extensions, clipBounds: [west, south, east, north] as [number, number, number, number], clipByInstance: false,
        getFillColor: (options.dark ? [168, 196, 212, options.issueActive ? 40 : 52] : [135, 145, 153, options.issueActive ? 38 : 46]) as [number, number, number, number],
        getLineColor: (options.dark ? [150, 184, 200, 95] : [105, 115, 125, 75]) as [number, number, number, number],
        lineWidthUnits: "pixels" as const, getLineWidth: 1,
        parameters: { depthWriteEnabled: false },
      };
      return [
        new GeoJsonLayer<BuildingProperties, ClipExtensionProps>(common, {
          id: `${props.id}-volume`, data: props.data.features.filter((f) => f.properties.displayHeight > 0),
          extruded: true, stroked: false, getElevation: (f) => f.properties.displayHeight,
          material: { ambient: 0.65, diffuse: 0.45, shininess: 8, specularColor: [30, 30, 30] },
        }),
        new GeoJsonLayer<BuildingProperties, ClipExtensionProps>(common, {
          id: `${props.id}-outline`, data: props.data.features.filter((f) => f.properties.displayHeight === 0),
          extruded: false, filled: false, stroked: true,
        }),
      ];
    },
  });
}
