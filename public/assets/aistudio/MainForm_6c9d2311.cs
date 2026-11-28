using System;
using System.Collections;
using System.Collections.Generic;
using System.ComponentModel;
using System.Configuration;
using System.Data.Common;
using System.Data.OleDb;
using System.Diagnostics;
using System.Drawing;
using System.Globalization;
using System.IO;
using System.Management;
using System.Resources;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Threading.Tasks;
using System.Timers;
using System.Windows.Forms;
using ADODB;
using ADOX;
using CCWin.SkinClass;
using CCWin.SkinControl;
using Microsoft.Win32;
using ProgrammingToolPlugin;
using STM8Burn.DriverInterface;
using STM8Burn.Properties;
using Sunny.UI;

namespace STM8Burn;

public class MainForm : UIForm
{
	private delegate void SetCheckCallback(SkinRadioButton SkRadioButton, bool CheckFlag);

	public enum EEPROM_TYPE
	{
		ID_24C01,
		ID_24C02,
		ID_24C04,
		ID_24C08,
		ID_24C16,
		ID_24C32,
		ID_24C64,
		ID_24C128,
		ID_24C256,
		ID_24C512,
		ID_24C1024,
		ID_24C2048,
		ID_24C4096
	}

	public delegate void DefaulEventDelegate(object sender, EventArgs e);

	public enum HardwareEnum
	{
		Win32_Processor,
		Win32_PhysicalMemory,
		Win32_Keyboard,
		Win32_PointingDevice,
		Win32_FloppyDrive,
		Win32_DiskDrive,
		Win32_CDROMDrive,
		Win32_BaseBoard,
		Win32_BIOS,
		Win32_ParallelPort,
		Win32_SerialPort,
		Win32_SerialPortConfiguration,
		Win32_SoundDevice,
		Win32_SystemSlot,
		Win32_USBController,
		Win32_NetworkAdapter,
		Win32_NetworkAdapterConfiguration,
		Win32_Printer,
		Win32_PrinterConfiguration,
		Win32_PrintJob,
		Win32_TCPIPPrinterPort,
		Win32_POTSModem,
		Win32_POTSModemToSerialPort,
		Win32_DesktopMonitor,
		Win32_DisplayConfiguration,
		Win32_DisplayControllerConfiguration,
		Win32_VideoController,
		Win32_VideoSettings,
		Win32_TimeZone,
		Win32_SystemDriver,
		Win32_DiskPartition,
		Win32_LogicalDisk,
		Win32_LogicalDiskToPartition,
		Win32_LogicalMemoryConfiguration,
		Win32_PageFile,
		Win32_PageFileSetting,
		Win32_BootConfiguration,
		Win32_ComputerSystem,
		Win32_OperatingSystem,
		Win32_StartupCommand,
		Win32_Service,
		Win32_Group,
		Win32_GroupUser,
		Win32_UserAccount,
		Win32_Process,
		Win32_Thread,
		Win32_Share,
		Win32_NetworkClient,
		Win32_NetworkProtocol,
		Win32_PnPEntity
	}

	public enum DeviceStatueTypeList
	{
		正常,
		在线无驱动,
		离线
	}

	private delegate void LabelText();

	private bool debugFlag = true;

	private Thread dfileThread = null;

	public string SocPath = "";

	private string FilePath = Environment.CurrentDirectory;

	private float Romsize = 0f;

	private ushort CheckSumHxs = 0;

	private ushort CheckSumFU = 0;

	private ushort[] CheckSumGAT32G = new ushort[3];

	private bool BAT32G_EE_FLAG = false;

	private bool STM8_EE_FLAG = false;

	private string[] LoadFilePath = null;

	private string FillZeroPath;

	private int FileSum = 0;

	private int MemSum = 0;

	private bool RL78BurnFlag = false;

	private bool HexLoadFlag;

	private bool BinLoadFlag = false;

	private long MdbIndex = 0L;

	private string[] a;

	private string burnfilepath;

	private int DspBurnIndex = 0;

	private int Stm32BurnIndex = 0;

	private bool PopupBoxFlag = false;

	private int McuTypeIndex = 0;

	private bool SetupFlag = false;

	private bool Jlink_SetupRunFlag = false;

	private bool Mesdown_SetupRunFlag = false;

	private bool RL78_SetupRunFlag = false;

	private bool CH341_SetupRunFlag = false;

	private bool ST_SetupRunFlag = false;

	private bool DSP_SetupRunFlag = false;

	private bool DSPXDS110_SetupRunFlag = false;

	private bool Ver2_2Flag = false;

	private bool WindowsIs64BitFlag = false;

	private bool BurnRunFlag = false;

	private int ReadDspFlag = 0;

	private bool Fu6562IsReadAction = false;

	private const string Fu6562RegKey = "Software\\MesBurn";

	private const string Fu6562RegValue = "Fu6562Crc";

	private Timer Fu6562ReadTimer = null;

	private DateTime Fu6562ReadStartTime = DateTime.Now;

	private string SetFile = "";

	private System.Timers.Timer TFind = new System.Timers.Timer();

	private string ReadSuccessText;

	private string CheckSumText;

	private string SolutionText;

	private string CheckMcuText;

	private string CheckLineText;

	private string CheckStlinkText;

	private string ReadFailText;

	private string CleanMcuSuccessText;

	private string CleanMcuFailText;

	private string McuBlank;

	private string McuDecryptionSuccessText;

	private string McuDecryptionFailText;

	private string FileCountText;

	private string BurnDataBlankText;

	private string McuNotBlankText;

	private string BurnSuccessText;

	private string CheckSumFailText;

	private string BurnCountText;

	private string BurnFailText;

	private string LoadFileSuccessText;

	private string FileFormatFailText;

	private string CheckFileFormatText;

	private string LookForMeText;

	private string BurnFileOutTimeText;

	private string BurnFileOutTimeTipsText3Day;

	private string BurnFileOutTimeTipsText7Day;

	private string LoadFileFailText;

	private string CheckLoadMcuText;

	private string FileSizeText;

	private string SpaceUseSizeText;

	private string SocprjPath = "";

	private string Cmd = "";

	private string ScPath = "C:\\Ccs_base_test";

	private string SocProgrampath = "C:\\Ccs_base_test\\program\\SocBurn.socprj";

	private string ScChipType = "";

	private ToolPlugin T = new ToolPlugin();

	private System.Timers.Timer burnTimer;

	private bool BurnOkFlag = false;

	private uint ProgressNum = 0u;

	private bool ProgressFlag = false;

	private int burnindex = 0;

	private string String_RFP_checksum;

	private bool RfpResultPending = false;

	private string key7 = "AB38";

	private string key6 = "E9D3";

	private string key5 = "D8FF";

	private string key4 = "EBEE";

	private int STM8_EE_CurrentIndex = 0;

	private int STM8_CurrentIndex = 0;

	private ArrayList LineList = new ArrayList();

	private ArrayList DESDLine = new ArrayList();

	private string[] Stm32FileHex = new string[1];

	private byte[] IneeHexBuff = new byte[131072];

	private string LoadBinName = "";

	private byte[] buff = new byte[4096];

	private byte[] Bytebuff;

	private string[] BinFilePath = new string[4096];

	private int EEnum;

	private EEPROM_TYPE CurrentEEtype;

	private long LoadBinCheckSum = 0L;

	private long BurnBinCheckSum = 0L;

	private uint AT24C10;

	private bool Flag = false;

	private byte Expand_bytes = 0;

	private long BaseAddr = 524288L;

	private long OffsetAddr = 0L;

	private const string Fs9236Root = "C:\\Ccs_base_test\\FS9236AS";

	private const string Fs9236ExeName = "FS9236AS_Sensorless_Debugger.exe";

	private const string Fs9236LogFile = "C:\\Ccs_base_test\\FS9236AS\\log\\cmdresult.txt";

	private bool Fs9236IsReadAction = false;

	private string exeFile = "";

	private string mcuFile = "";

	private string ufsFile = "";

	private string batFile = "";

	private ushort sumCheck = 0;

	private bool CanWriteFlag = false;

	private bool CheckSumDisFlag = false;

	private string CheckSum;

	private string STM32FileCheckSum;

	private bool STM32FileCheckSumFlag = false;

	private Stopwatch watch = new Stopwatch();

	private bool DspBurnOKFlag = false;

	private Process _burnProc;

	private int Rx23T5BurnFlag;

	private int Error4pinFlag;

	private int HxsCnt;

	private int HxsTryCnt;

	private bool Connect_Error = false;

	private byte SWMburnTwice = 0;

	private string binFilePath = "C:\\Ccs_base_test\\readback.hex";

	private uint checksum = 0u;

	private bool Read_enable = false;

	private uint lksFileCrc = 0u;

	private bool lksIsReadAction = false;

	private string StrburntoosNameBak = null;

	private string ChipTypeBak = null;

	public string StrburntoosName = "";

	public string StrburnCom = "";

	private int ProgressValue = 0;

	private IContainer components = null;

	public qudong stlink = new qudong();

	public DESDecrypt DESDecrypt = new DESDecrypt();

	private GroupBox groupBox1;

	private GroupBox groupBox4;

	private GroupBox groupBox2;

	private LinkLabel linkLabel1;

	private SkinRadioButton skinRadioButton1;

	private SkinRadioButton skinRadioButton2;

	private SkinRadioButton skinRadioButton3;

	private ToolStripStatusLabel ProgressLabel;

	private ToolStripProgressBar progressBar1;

	private ToolStripDropDownButton languageDropButton;

	private ToolStripMenuItem EnglishMenuItem;

	private ToolStripMenuItem ChineseMenuItem;

	private StatusStrip statusStrip1;

	private SkinButton CleanTextbox;

	private SkinButton BurnChip;

	private SkinButton Remote_Protec;

	private SkinButton CleanChip;

	private SkinButton ReadChip;

	private SkinComboBox ChipType;

	private SkinButton ReadUniqueID;

	private RichTextBox textBox1;

	private ToolStripStatusLabel toolStripStatusLabel1;

	private Button MecButton;

	private SkinButton loadFileButton;

	public event DelExitStdOutput ExitStdOutput;

	public event DelReadStdOutput ReadStdOutput;

	public event DelReadErrOutput ReadErrOutput;

	[DllImport("kernel32.dll", CharSet = CharSet.Auto, SetLastError = true)]
	private static extern IntPtr CreateFile(string fileName, uint desiredAccess, uint shareMode, uint securityAttributes, uint creationDisposition, uint flagsAndAttributes, uint templateFile);

	[DllImport("kernel32.dll", SetLastError = true)]
	private static extern int CloseHandle(IntPtr hObject);

	[DllImport("kernel32.dll", SetLastError = true)]
	internal static extern int DeviceIoControl(IntPtr hDevice, uint dwIoControlCode, uint[] lpInBuffer, int nInBufferSize, byte[] lpOutbuffer, int nOutBufferSize, ref int lpByteReturned, IntPtr lpOverlapped);

	[DllImport("user32.dll", CharSet = CharSet.Auto)]
	private static extern IntPtr FindWindow(string lpClassName, string lpWindowName);

	[DllImport("user32.dll", CharSet = CharSet.Auto)]
	public static extern int PostMessage(IntPtr hWnd, int msg, IntPtr wParam, IntPtr lParam);

	[DllImport("EEBurnTool.dll", CallingConvention = CallingConvention.StdCall)]
	private static extern long CH341OpenDevice(byte index);

	[DllImport("EEBurnTool.dll", CallingConvention = CallingConvention.StdCall)]
	private static extern void CH341CloseDevice(byte index);

	[DllImport("EEBurnTool.dll", CallingConvention = CallingConvention.StdCall)]
	private static extern long CH341GetVersion();

	[DllImport("EEBurnTool.dll", CallingConvention = CallingConvention.StdCall)]
	private static extern bool CH341ResetDevice(byte index);

	[DllImport("EEBurnTool.dll", CallingConvention = CallingConvention.StdCall)]
	private static extern bool CH341ReadEEPROM(byte index, EEPROM_TYPE EEType, int address, int length, ref byte buff);

	[DllImport("EEBurnTool.dll", CallingConvention = CallingConvention.StdCall)]
	private static extern bool CH341WriteEEPROM(byte index, EEPROM_TYPE EEType, int address, int length, IntPtr buff);

	[DllImport("EEBurnTool.dll", CallingConvention = CallingConvention.StdCall)]
	private static extern bool CH341EppReadData(byte index, ref byte[] buff, ref int length);

	public MainForm()
	{
		//IL_0159: Unknown result type (might be due to invalid IL or missing references)
		//IL_0163: Expected Obj, but got Unknown
		//IL_054a: Unknown result type (might be due to invalid IL or missing references)
		//IL_03ab: Unknown result type (might be due to invalid IL or missing references)
		try
		{
			InitializeComponent();
			WindowsIs64BitFlag = Environment.Is64BitOperatingSystem;
			((ApplicationSettingsBase)Settings.Default).Reload();
			if (Settings.Default.BaseTime < DateTime.Now.Ticks)
			{
				Settings.Default.BaseTime = DateTime.Now.Ticks;
				((SettingsBase)Settings.Default).Save();
			}
			else
			{
				MessageBox.Show("当前时间不对,请重设时间", "重设本地时间", (MessageBoxButtons)0, (MessageBoxIcon)16, (MessageBoxDefaultButton)0, (MessageBoxOptions)2097152);
				((Form)this).Close();
			}
			if (Settings.Default.LanguageType == 0)
			{
				Thread.CurrentThread.CurrentUICulture = new CultureInfo("zh-CHS");
			}
			else if (Settings.Default.LanguageType == 1)
			{
				Thread.CurrentThread.CurrentUICulture = new CultureInfo("en-US");
			}
			UpDataUILanguage();
			CmdInit();
			DelectDspFile();
			((Control)ChipType).Text = Settings.Default.McuType;
			if (((Control)ChipType).Text.Contains("ST") || ((Control)ChipType).Text.Contains("BAT"))
			{
				stlink.Setting(((Control)ChipType).Text, ref FilePath);
			}
			TypeInit();
			ChipType_DataUpdate();
			if (((Control)ChipType).Text.Contains("ST") || ((Control)ChipType).Text.Contains("BAT"))
			{
				stlink.GetIdFunc("PROGRAM MEMORY");
			}
			TFind.AutoReset = true;
			TFind.Elapsed += TFind_Elapsed;
			TFind.Interval = 500.0;
			TFind.Enabled = true;
		}
		catch (Exception ex)
		{
			if (debugFlag)
			{
				MessageBox.Show(ex.Message + "[1]");
			}
		}
	}

	private string CmdHand(string exe, string Arguments)
	{
		//IL_0048: Unknown result type (might be due to invalid IL or missing references)
		//IL_011a: Unknown result type (might be due to invalid IL or missing references)
		//IL_00f2: Unknown result type (might be due to invalid IL or missing references)
		try
		{
			ProcessStartInfo processStartInfo = new ProcessStartInfo(exe);
			processStartInfo.Arguments = Arguments;
			processStartInfo.CreateNoWindow = true;
			processStartInfo.RedirectStandardOutput = true;
			processStartInfo.RedirectStandardInput = true;
			processStartInfo.UseShellExecute = false;
			Process process = Process.Start(processStartInfo);
			if (process == null)
			{
				MessageBox.Show("进程启动失败，请检查权限或程序路径。\r\nProcess startup failed. Please check the permissions or program path.");
				throw new InvalidOperationException("进程启动失败，请检查权限或程序路径。\r\nProcess startup failed. Please check the permissions or program path.");
			}
			StreamReader standardOutput = process.StandardOutput;
			string text = standardOutput.ReadLine() + "\r\n";
			while (!standardOutput.EndOfStream)
			{
				text = text + standardOutput.ReadLine() + "\r\n";
			}
			process.WaitForExit();
			process.Close();
			standardOutput.Close();
			return text;
		}
		catch (Exception ex)
		{
			if (debugFlag)
			{
				if (Settings.Default.LanguageType == 0)
				{
					MessageBox.Show("当前操作需要更高权限才能正常运行。\n\n请关闭软件后，**右键点击程序 → 选择「以管理员身份运行」**，即可解决。\n\n错误信息：" + ex.Message + " [2.1]", "权限不足", (MessageBoxButtons)0, (MessageBoxIcon)48);
				}
				else
				{
					MessageBox.Show("Higher privileges are required for this operation.\n\nPlease close the program, right‑click it, and select \"Run as administrator\" to resolve the issue.\n\nError info: " + ex.Message + " [2.1]", "Insufficient Permissions", (MessageBoxButtons)0, (MessageBoxIcon)48);
				}
			}
			return null;
		}
	}

	private bool FindDevices(string Arguments, string devicename)
	{
		try
		{
			string[] array = Arguments.Split(new char[1] { ' ' }, StringSplitOptions.RemoveEmptyEntries);
			if (array.Length < 2)
			{
				return false;
			}
			string text = array[1];
			int startIndex = text.IndexOf("VID_") + 4;
			int startIndex2 = text.IndexOf("PID_") + 4;
			string vid = text.Substring(startIndex, 4);
			string pid = text.Substring(startIndex2, 4);
			switch (GetDeviceStatue(vid, pid, devicename))
			{
			case DeviceStatueTypeList.在线无驱动:
				SetupFlag = true;
				return true;
			case DeviceStatueTypeList.正常:
				return true;
			default:
				return false;
			}
		}
		catch
		{
			return false;
		}
	}

	private static DeviceStatueTypeList GetDeviceStatue(string vid, string pid, string descKeyword = "")
	{
		//IL_002e: Unknown result type (might be due to invalid IL or missing references)
		//IL_0034: Expected Obj, but got Unknown
		string text = "SELECT Status, Description, DeviceId FROM Win32_PnPEntity WHERE DeviceId LIKE '%VID_" + vid + "&PID_" + pid + "%'";
		ManagementObjectSearcher val = new ManagementObjectSearcher(text);
		try
		{
			ManagementObjectCollection val2 = val.Get();
			try
			{
				if (val2.Count == 0)
				{
					return DeviceStatueTypeList.离线;
				}
				bool flag = false;
				ManagementObjectEnumerator enumerator = val2.GetEnumerator();
				try
				{
					while (enumerator.MoveNext())
					{
						ManagementBaseObject current = enumerator.Current;
						string text2 = current["Status"]?.ToString()?.Trim() ?? string.Empty;
						string text3 = current["Description"]?.ToString()?.Trim() ?? string.Empty;
						string text4 = current["DeviceId"]?.ToString()?.Trim() ?? string.Empty;
						if (!string.IsNullOrWhiteSpace(descKeyword) && text3.IndexOf(descKeyword, StringComparison.OrdinalIgnoreCase) < 0 && text4.IndexOf(descKeyword, StringComparison.OrdinalIgnoreCase) < 0 && !(descKeyword == "HXLink110V1-ISO"))
						{
							if (!text2.Equals("OK", StringComparison.OrdinalIgnoreCase))
							{
								flag = true;
							}
							continue;
						}
						if (!text2.Equals("OK", StringComparison.OrdinalIgnoreCase))
						{
							return DeviceStatueTypeList.在线无驱动;
						}
						return DeviceStatueTypeList.正常;
					}
				}
				finally
				{
					((IDisposable)enumerator)?.Dispose();
				}
				if (flag)
				{
					return DeviceStatueTypeList.在线无驱动;
				}
			}
			finally
			{
				((IDisposable)val2)?.Dispose();
			}
		}
		finally
		{
			((IDisposable)val)?.Dispose();
		}
		return DeviceStatueTypeList.离线;
	}

	private bool FindDevicesWin10(string Arguments, string devicename)
	{
		try
		{
			string text = null;
			text = ((!Environment.Is64BitOperatingSystem) ? (AppDomain.CurrentDomain.BaseDirectory + "\\DriverInterface\\Devcon\\devcon_x86.exe") : (AppDomain.CurrentDomain.BaseDirectory + "\\DriverInterface\\Devcon\\devcon_x64.exe"));
			string[] array = Arguments.Split(new char[1] { ' ' });
			string text2 = CmdHand(text, "status " + array[1]);
			if (text2.Contains("The device has the following problem:"))
			{
				SetupFlag = true;
				return true;
			}
			text2 = CmdHand(text, Arguments);
			if (text2.Contains(devicename))
			{
				return true;
			}
			return false;
		}
		catch (Exception)
		{
			return false;
		}
	}

	private void FindDevices()
	{
		//IL_0ed2: Unknown result type (might be due to invalid IL or missing references)
		//IL_0208: Unknown result type (might be due to invalid IL or missing references)
		//IL_02bb: Unknown result type (might be due to invalid IL or missing references)
		//IL_0363: Unknown result type (might be due to invalid IL or missing references)
		//IL_0cac: Unknown result type (might be due to invalid IL or missing references)
		//IL_040b: Unknown result type (might be due to invalid IL or missing references)
		//IL_0d4e: Unknown result type (might be due to invalid IL or missing references)
		//IL_04be: Unknown result type (might be due to invalid IL or missing references)
		//IL_080e: Unknown result type (might be due to invalid IL or missing references)
		//IL_08b6: Unknown result type (might be due to invalid IL or missing references)
		//IL_095f: Unknown result type (might be due to invalid IL or missing references)
		try
		{
			AutoResetEvent autoResetEvent = new AutoResetEvent(initialState: false);
			bool flag = false;
			bool flag2 = false;
			bool flag3 = false;
			string text = "";
			while (true)
			{
				if (BurnRunFlag || Read_enable)
				{
					Thread.Sleep(200);
					continue;
				}
				Console.WriteLine(DateTime.Now.ToString());
				if (!IsRenesasChipSelected() && FindDevices("find USB\\VID_1B3F&PID_8000", "USB ") && ((Control)skinRadioButton1).Text == "F")
				{
					StrburntoosName = "F";
					StrburnCom = GetComList();
					skinRadioButton1.BaseColor = Color.Green;
					((Control)skinRadioButton1).ForeColor = skinRadioButton1.BaseColor;
					SetCheck(skinRadioButton1, CheckFlag: true);
				}
				else if (!IsRenesasChipSelected() && FindDevices("find USB\\VID_30CC&PID_9527", "USB "))
				{
					StrburntoosName = "ES";
					skinRadioButton1.BaseColor = Color.Green;
					((Control)skinRadioButton1).ForeColor = skinRadioButton1.BaseColor;
					SetCheck(skinRadioButton1, CheckFlag: true);
				}
				else if (!IsRenesasChipSelected() && FindDevices("find USB\\VID_30CC&PID_9528", "USB "))
				{
					StrburntoosName = "ES Pro";
					skinRadioButton1.BaseColor = Color.Green;
					((Control)skinRadioButton1).ForeColor = skinRadioButton1.BaseColor;
					SetCheck(skinRadioButton1, CheckFlag: true);
				}
				else if (FindDevices("find USB\\VID_045B&PID_0212", "Renesas Virtual UART"))
				{
					if (SetupFlag && !RL78_SetupRunFlag)
					{
						RL78_SetupRunFlag = true;
						RL78_Setup();
						MessageBox.Show("RL78驱动已安装成功", "RL78驱动程序", (MessageBoxButtons)0, (MessageBoxIcon)64);
					}
					SetupFlag = false;
					StrburnCom = GetComList();
					skinRadioButton1.BaseColor = Color.Green;
					((Control)skinRadioButton1).ForeColor = skinRadioButton1.BaseColor;
					SetCheck(skinRadioButton1, CheckFlag: true);
					StrburntoosName = "EZ-CUBE";
				}
				else if (FindDevices("find USB\\VID_045B&PID_82A0", "E2L:_EZ2"))
				{
					if (SetupFlag && !RL78_SetupRunFlag)
					{
						RL78_SetupRunFlag = true;
						RL78_Setup();
						MessageBox.Show("RL78驱动已安装成功", "RL78驱动程序", (MessageBoxButtons)0, (MessageBoxIcon)64);
					}
					SetupFlag = false;
					skinRadioButton1.BaseColor = Color.Green;
					((Control)skinRadioButton1).ForeColor = skinRadioButton1.BaseColor;
					SetCheck(skinRadioButton1, CheckFlag: true);
					StrburntoosName = "EZ-CUBE2";
				}
				else if (FindDevices("find USB\\VID_045B&PID_82A0", "E2L:_EZ3"))
				{
					if (SetupFlag && !RL78_SetupRunFlag)
					{
						RL78_SetupRunFlag = true;
						RL78_Setup();
						MessageBox.Show("RL78驱动已安装成功", "RL78驱动程序", (MessageBoxButtons)0, (MessageBoxIcon)64);
					}
					SetupFlag = false;
					skinRadioButton1.BaseColor = Color.Green;
					((Control)skinRadioButton1).ForeColor = skinRadioButton1.BaseColor;
					SetCheck(skinRadioButton1, CheckFlag: true);
					StrburntoosName = "EZ-CUBE3";
				}
				else if (FindDevices("find USB\\VID_045B&PID_82A0", "E2 Lite"))
				{
					if (SetupFlag && !RL78_SetupRunFlag)
					{
						RL78_SetupRunFlag = true;
						RL78_Setup();
						MessageBox.Show("RL78驱动已安装成功", "RL78驱动程序", (MessageBoxButtons)0, (MessageBoxIcon)64);
					}
					SetupFlag = false;
					skinRadioButton1.BaseColor = Color.Green;
					((Control)skinRadioButton1).ForeColor = skinRadioButton1.BaseColor;
					SetCheck(skinRadioButton1, CheckFlag: true);
					StrburntoosName = "E2 Lite";
				}
				else if (!IsRenesasChipSelected() && FindDevices("find USB\\VID_0483&PID_3748", "STLink"))
				{
					if (SetupFlag && !ST_SetupRunFlag)
					{
						ST_SetupRunFlag = true;
						ST_Setup();
						MessageBox.Show("ST驱动已安装成功", "ST驱动程序", (MessageBoxButtons)0, (MessageBoxIcon)64);
					}
					SetupFlag = false;
					skinRadioButton1.BaseColor = Color.Green;
					((Control)skinRadioButton1).ForeColor = skinRadioButton1.BaseColor;
					SetCheck(skinRadioButton1, CheckFlag: true);
					StrburntoosName = "ST-LINK";
				}
				else if (!IsRenesasChipSelected() && FindDevices("find USB\\VID_0483&PID_5750", "USB"))
				{
					StrburntoosName = "SC";
					SetupFlag = false;
					skinRadioButton1.BaseColor = Color.Green;
					((Control)skinRadioButton1).ForeColor = skinRadioButton1.BaseColor;
					SetCheck(skinRadioButton1, CheckFlag: true);
					McuTypeIndex = 5;
				}
				else if (StrburntoosName != "MesDown" && StrburntoosName != "JLINK")
				{
					skinRadioButton1.BaseColor = Color.Black;
					((Control)skinRadioButton1).ForeColor = skinRadioButton1.BaseColor;
					SetCheck(skinRadioButton1, CheckFlag: false);
				}
				if (!IsRenesasChipSelected() && FindDevices("find USB\\VID_1B3F&PID_8000", "USB "))
				{
					StrburntoosName = "FU";
					SetupFlag = false;
					skinRadioButton1.BaseColor = Color.Green;
					((Control)skinRadioButton1).ForeColor = skinRadioButton1.BaseColor;
					SetCheck(skinRadioButton1, CheckFlag: true);
				}
				else if (!IsRenesasChipSelected() && FindDevices("find USB\\VID_30CC&PID_9527", "USB "))
				{
					StrburntoosName = "ES";
					skinRadioButton1.BaseColor = Color.Green;
					((Control)skinRadioButton1).ForeColor = skinRadioButton1.BaseColor;
					SetCheck(skinRadioButton1, CheckFlag: true);
				}
				else if (!IsRenesasChipSelected() && FindDevices("find USB\\VID_30CC&PID_9528", "USB "))
				{
					StrburntoosName = "ES Pro";
					skinRadioButton1.BaseColor = Color.Green;
					((Control)skinRadioButton1).ForeColor = skinRadioButton1.BaseColor;
					SetCheck(skinRadioButton1, CheckFlag: true);
				}
				else if (!IsRenesasChipSelected() && FindDevices("find USB\\VID_0483&PID_5750", "USB"))
				{
					StrburntoosName = "SC";
					SetupFlag = false;
					skinRadioButton1.BaseColor = Color.Green;
					((Control)skinRadioButton1).ForeColor = skinRadioButton1.BaseColor;
					SetCheck(skinRadioButton1, CheckFlag: true);
					McuTypeIndex = 5;
				}
				else if (!IsRenesasChipSelected() && FindDevices("find USB\\VID_1366&PID_0105&MI_02", "J-Link driver"))
				{
					StrburntoosName = "JLINK";
					if (SetupFlag && !Jlink_SetupRunFlag)
					{
						Jlink_SetupRunFlag = true;
						Jlink_Setup();
						MessageBox.Show("Jlink驱动已安装成功", "Jlink驱动程序", (MessageBoxButtons)0, (MessageBoxIcon)64);
					}
					SetupFlag = false;
					skinRadioButton1.BaseColor = Color.Green;
					((Control)skinRadioButton1).ForeColor = skinRadioButton1.BaseColor;
					SetCheck(skinRadioButton1, CheckFlag: true);
				}
				else if (!IsRenesasChipSelected() && FindDevices("find USB\\VID_1A86&PID_5512", "CH341"))
				{
					if (SetupFlag && !CH341_SetupRunFlag)
					{
						CH341_SetupRunFlag = true;
						CH341_Setup();
						MessageBox.Show("CH341驱动已安装成功", "CH341驱动程序", (MessageBoxButtons)0, (MessageBoxIcon)64);
					}
					SetupFlag = false;
					skinRadioButton3.BaseColor = Color.Green;
					((Control)skinRadioButton3).ForeColor = skinRadioButton3.BaseColor;
					SetCheck(skinRadioButton3, CheckFlag: true);
					StrburntoosName = "CH341";
				}
				else if (FindDevices("find USB\\VID_1A86&PID_7594*", "MesDown"))
				{
					if (SetupFlag && !Mesdown_SetupRunFlag)
					{
						Mesdown_SetupRunFlag = true;
						MesDown_Setup();
						MessageBox.Show("MesDown驱动已安装成功", "MesDown驱动程序", (MessageBoxButtons)0, (MessageBoxIcon)64);
					}
					SetupFlag = false;
					StrburnCom = GetComList();
					if (McuTypeIndex == 3)
					{
						skinRadioButton1.BaseColor = Color.Black;
						((Control)skinRadioButton1).ForeColor = skinRadioButton1.BaseColor;
						SetCheck(skinRadioButton1, CheckFlag: false);
						skinRadioButton3.BaseColor = Color.Green;
						((Control)skinRadioButton3).ForeColor = skinRadioButton3.BaseColor;
						SetCheck(skinRadioButton3, CheckFlag: true);
					}
					else
					{
						skinRadioButton3.BaseColor = Color.Black;
						((Control)skinRadioButton3).ForeColor = skinRadioButton3.BaseColor;
						SetCheck(skinRadioButton3, CheckFlag: false);
						skinRadioButton1.BaseColor = Color.Green;
						((Control)skinRadioButton1).ForeColor = skinRadioButton1.BaseColor;
						SetCheck(skinRadioButton1, CheckFlag: true);
					}
					StrburntoosName = "MesDown";
				}
				else if (McuTypeIndex == 3)
				{
					skinRadioButton3.BaseColor = Color.Black;
					((Control)skinRadioButton3).ForeColor = skinRadioButton3.BaseColor;
					SetCheck(skinRadioButton3, CheckFlag: false);
				}
				else if (!FindDevices("find USB\\VID_045B&PID_82A0", "E2 Lite") && !FindDevices("find USB\\VID_045B&PID_82A0", "E2L:_EZ2") && !FindDevices("find USB\\VID_045B&PID_82A0", "E2L:_EZ3") && !FindDevices("find USB\\VID_045B&PID_0212", "Renesas Virtual UART") && !FindDevices("find USB\\VID_0483&PID_3748", "STLink"))
				{
					skinRadioButton1.BaseColor = Color.Black;
					((Control)skinRadioButton1).ForeColor = skinRadioButton1.BaseColor;
					SetCheck(skinRadioButton1, CheckFlag: false);
				}
				if (!IsRenesasChipSelected())
				{
					if (FindDevices("find USB\\VID_0D28&PID_0204&MI_04", "HXLink110V1-ISO"))
					{
						if (SetupFlag)
						{
						}
						SetupFlag = false;
						skinRadioButton2.BaseColor = Color.DeepSkyBlue;
						((Control)skinRadioButton2).ForeColor = Color.Green;
						SetCheck(skinRadioButton2, CheckFlag: true);
						StrburntoosName = "DAP";
					}
					else if (FindDevices("find USB\\VID_0D28&PID_0204&MI_04", "CMSIS-DAP v2"))
					{
						if (SetupFlag)
						{
						}
						SetupFlag = false;
						skinRadioButton2.BaseColor = Color.DeepSkyBlue;
						((Control)skinRadioButton2).ForeColor = Color.Green;
						SetCheck(skinRadioButton2, CheckFlag: true);
						StrburntoosName = "DAP";
					}
					else if (FindDevices("find USB\\VID_0451&PID_BEF3&MI_06", "XDS110 Class Data Port"))
					{
						if (SetupFlag && !DSPXDS110_SetupRunFlag)
						{
							DSPXDS110_SetupRunFlag = true;
							DSPXDS110_Setup();
							MessageBox.Show("DSP驱动已安装成功", "XDS110 Drive Setup", (MessageBoxButtons)0, (MessageBoxIcon)64);
						}
						SetupFlag = false;
						skinRadioButton2.BaseColor = Color.DeepSkyBlue;
						((Control)skinRadioButton2).ForeColor = Color.Green;
						SetCheck(skinRadioButton2, CheckFlag: true);
						StrburntoosName = "XDS110";
					}
					else if (FindDevices("find USB\\VID_0403&PID_A6D0&MI_00", "XDS100"))
					{
						if (SetupFlag && !DSP_SetupRunFlag)
						{
							DSP_SetupRunFlag = true;
							DSP_Setup();
							MessageBox.Show("DSP驱动已安装成功", "XDS100V2 Drive Setup", (MessageBoxButtons)0, (MessageBoxIcon)64);
						}
						SetupFlag = false;
						skinRadioButton2.BaseColor = Color.DeepSkyBlue;
						((Control)skinRadioButton2).ForeColor = Color.Green;
						SetCheck(skinRadioButton2, CheckFlag: true);
						StrburntoosName = "DSP";
					}
					else if (FindDevices("find USB\\VID_0403&PID_A6D1&MI_00", "XDS100v3"))
					{
						SetupFlag = false;
						skinRadioButton2.BaseColor = Color.DeepSkyBlue;
						((Control)skinRadioButton2).ForeColor = Color.Green;
						SetCheck(skinRadioButton2, CheckFlag: true);
						StrburntoosName = "XDS100v3";
					}
					else
					{
						skinRadioButton2.BaseColor = Color.Black;
						((Control)skinRadioButton2).ForeColor = skinRadioButton2.BaseColor;
						SetCheck(skinRadioButton2, CheckFlag: false);
					}
				}
				if (((RadioButton)skinRadioButton1).Checked != flag || ((RadioButton)skinRadioButton2).Checked != flag2 || ((RadioButton)skinRadioButton3).Checked != flag3 || StrburntoosName != text)
				{
					flag = ((RadioButton)skinRadioButton1).Checked;
					flag2 = ((RadioButton)skinRadioButton2).Checked;
					flag3 = ((RadioButton)skinRadioButton3).Checked;
					text = StrburntoosName;
					RefreshBurnerStatus();
				}
			}
		}
		catch (Exception ex)
		{
			if (debugFlag)
			{
				MessageBox.Show(ex.Message + "[3]");
			}
		}
	}

	private void RefreshBurnerStatus()
	{
		//IL_0032: Unknown result type (might be due to invalid IL or missing references)
		//IL_003c: Expected Obj, but got Unknown
		if (((Control)this).IsDisposed || !((Control)this).IsHandleCreated)
		{
			return;
		}
		if (((Control)this).InvokeRequired)
		{
			try
			{
				((Control)this).Invoke((Delegate)new MethodInvoker(RefreshBurnerStatus));
				return;
			}
			catch
			{
				return;
			}
		}
		try
		{
			bool flag = Settings.Default.LanguageType == 0;
			string text = ((Control)ChipType).Text;
			bool flag2 = ((RadioButton)skinRadioButton1).Checked;
			bool flag3 = ((RadioButton)skinRadioButton2).Checked;
			bool flag4 = ((RadioButton)skinRadioButton3).Checked;
			string text2 = null;
			bool flag5 = flag2;
			if (text.Contains("SC"))
			{
				if (flag)
				{
					text2 = (flag2 ? "SC烧录器:OK" : "SC烧录器:No");
				}
				else
				{
					text2 = (flag2 ? "SCburn :OK" : "SCburn :No");
				}
			}
			else if (text.Contains("ES") || text.Contains("FS030"))
			{
				if (flag)
				{
					if (StrburntoosName == "ES Pro")
					{
						text2 = (flag2 ? "ES Pro烧录器:OK" : "ES Pro烧录器:No");
					}
					else
					{
						text2 = (flag2 ? "ES烧录器:OK" : "ES烧录器:No");
					}
				}
				else if (StrburntoosName == "ES Pro")
				{
					text2 = (flag2 ? "ESburn Pro:OK" : "ESburn Pro:No");
				}
				else
				{
					text2 = (flag2 ? "ESburn OK" : "ESburn No");
				}
			}
			else if (text.Contains("FU") || text.Contains("FS9236AS") || text.Contains("FR") || text.Contains("WM"))
			{
				if (flag)
				{
					text2 = (flag2 ? "F烧录器:OK" : "F烧录器:No");
				}
				else
				{
					text2 = (flag2 ? "Fburn :OK" : "Fburn :No");
				}
			}
			else if (text.Contains("R5F") || text.Contains("R7F") || text.Contains("Rx") || text.Contains("LKS"))
			{
				if (StrburntoosName == "JLINK")
				{
					if (flag)
					{
						text2 = (flag2 ? "J-Link 烧录器:OK" : "J-Link 烧录器:No");
					}
					else
					{
						text2 = (flag2 ? "J-Link :OK" : "J-Link :No");
					}
				}
				else if (StrburntoosName == "EZ-CUBE")
				{
					if (flag)
					{
						text2 = (flag2 ? "EZCUBE烧录器:OK" : "EZCUBE烧录器:No");
					}
					else
					{
						text2 = (flag2 ? "EZCUBE BurnTool:OK" : "EZCUBE BurnTool:No");
					}
				}
				else if (StrburntoosName == "EZ-CUBE2")
				{
					if (flag)
					{
						text2 = (flag2 ? "EZCUBE2烧录器:OK" : "EZCUBE2烧录器:No");
					}
					else
					{
						text2 = (flag2 ? "EZCUBE2 BurnTool:OK" : "EZCUBE2 BurnTool:No");
					}
				}
				else if (StrburntoosName == "EZ-CUBE3")
				{
					if (flag)
					{
						text2 = (flag2 ? "EZCUBE3烧录器:OK" : "EZCUBE3烧录器:No");
					}
					else
					{
						text2 = (flag2 ? "EZCUBE3 BurnTool:OK" : "EZCUBE3 BurnTool:No");
					}
				}
				else if (StrburntoosName == "E2 Lite")
				{
					if (flag)
					{
						text2 = (flag2 ? "E2 Lite烧录器:OK" : "E2 Lite烧录器:No");
					}
					else
					{
						text2 = (flag2 ? "E2 Lite BurnTool:OK" : "E2 Lite BurnTool:No");
					}
				}
				else if (StrburntoosName == "MesDown")
				{
					if (flag)
					{
						text2 = (flag2 ? "MesDown烧录器:OK" : "MesDown烧录器:No");
					}
					else
					{
						text2 = (flag2 ? "MesDown BurnTool:OK" : "MesDown BurnTool:No");
					}
				}
			}
			else if (text.Contains("STM") || text.Contains("BAT32G"))
			{
				if (flag)
				{
					text2 = (flag2 ? "ST烧录器：已连接" : "ST烧录器：未连接");
				}
				else
				{
					text2 = (flag2 ? "STburnBox:OK" : "STburnBox:No");
				}
			}
			else if (text.Contains("TMS") || text.Contains("HXS") || text.Contains("EDC") || text.Contains("EDD"))
			{
				flag5 = flag3;
				if (StrburntoosName == "DAP")
				{
					if (flag)
					{
						text2 = (flag3 ? "DAP：已连接" : "DAP：未连接");
					}
					else
					{
						text2 = (flag3 ? "DAP:OK" : "DAP:No");
					}
				}
				else if (StrburntoosName == "XDS110")
				{
					if (flag)
					{
						text2 = (flag3 ? "XDS110：已连接" : "XDS110：未连接");
					}
					else
					{
						text2 = (flag3 ? "XDS110:OK" : "XDS110:No");
					}
				}
				else if (StrburntoosName == "XDS100v3")
				{
					if (flag)
					{
						text2 = (flag3 ? "XDS100V3：已连接" : "XDS100V3：未连接");
					}
					else
					{
						text2 = (flag3 ? "XDS100V3:OK" : "XDS100V3:No");
					}
				}
				else if (StrburntoosName == "DSP")
				{
					if (flag)
					{
						text2 = (flag3 ? "XDS100V2：已连接" : "XDS100V2：未连接");
					}
					else
					{
						text2 = (flag3 ? "XDS100V2:OK" : "XDS100V2:No");
					}
				}
			}
			else
			{
				flag5 = flag4;
				if (StrburntoosName == "MesDown")
				{
					if (flag)
					{
						text2 = (flag4 ? "MesDown烧录器:OK" : "MesDown烧录器:No");
					}
					else
					{
						text2 = (flag4 ? "MesDown BurnTool:OK" : "MesDown BurnTool:No");
					}
				}
				else if (flag)
				{
					text2 = (flag4 ? "EE烧录器：已连接" : "EE烧录器：未连接");
				}
				else
				{
					text2 = (flag4 ? "EEburnBox:OK" : "EEburnBox:No");
				}
			}
			if (text2 != null)
			{
				((ToolStripItem)toolStripStatusLabel1).Text = text2;
			}
			((ToolStripItem)toolStripStatusLabel1).ForeColor = (flag5 ? Color.Green : ((Control)this).ForeColor);
		}
		catch
		{
		}
	}

	private bool IsRenesasChipSelected()
	{
		try
		{
			string text = ((Control)ChipType).Text.Trim();
			if (string.IsNullOrEmpty(text))
			{
				return false;
			}
			return text.StartsWith("R5F") || text.StartsWith("R7F") || text.StartsWith("Rx") || text.StartsWith("R7FA") || text.StartsWith("R5F5") || text.Contains("RL78");
		}
		catch
		{
			return false;
		}
	}

	public static void DelectDir(string srcPath)
	{
		//IL_006f: Unknown result type (might be due to invalid IL or missing references)
		try
		{
			DirectoryInfo directoryInfo = new DirectoryInfo(srcPath);
			FileSystemInfo[] fileSystemInfos = directoryInfo.GetFileSystemInfos();
			FileSystemInfo[] array = fileSystemInfos;
			foreach (FileSystemInfo fileSystemInfo in array)
			{
				if (fileSystemInfo is DirectoryInfo)
				{
					DirectoryInfo directoryInfo2 = new DirectoryInfo(fileSystemInfo.FullName);
					directoryInfo2.Delete(recursive: true);
				}
				else
				{
					File.Delete(fileSystemInfo.FullName);
				}
			}
		}
		catch (Exception ex)
		{
			MessageBox.Show(ex.ToString());
			throw;
		}
	}

	private void ST_OptionFileCreat()
	{
		if (File.Exists(FilePath + "\\ProteOption.bin"))
		{
			File.Delete(FilePath + "\\ProteOption.bin");
		}
		string text = "";
		StreamWriter streamWriter = new StreamWriter(FilePath + "\\ProteOption.bin");
		text = ":01480000AA0D+\r\n";
		text += ":0148010000B6+\r\n";
		text += ":0148030000B4+\r\n";
		text += ":0148050000B2+\r\n";
		text += ":0148070000B0+\r\n";
		text += ":0148090000AE+\r\n";
		text += ":01480B0000AC+\r\n";
		text += ":01480D0000AA+\r\n";
		text += ":01487E000039+\r\n";
		text += ":00000001FF+\r\n";
		streamWriter.WriteLine(text);
		streamWriter.Close();
		if (File.Exists(FilePath + "\\CleanOption.bin"))
		{
			File.Delete(FilePath + "\\CleanOption.bin");
		}
		text = "";
		streamWriter = new StreamWriter(FilePath + "\\CleanOption.bin");
		text = ":0148000000B7+\r\n";
		text += ":0148010000B6+\r\n";
		text += ":0148030000B4+\r\n";
		text += ":0148050000B2+\r\n";
		text += ":0148070000B0+\r\n";
		text += ":0148090000AE+\r\n";
		text += ":01480B0000AC+\r\n";
		text += ":01480D0000AA+\r\n";
		text += ":01487E000039+\r\n";
		text += ":00000001FF+\r\n";
		streamWriter.WriteLine(text);
		streamWriter.Close();
	}

	private void CopyDirectory(string srcdir, string desdir)
	{
		//IL_0137: Unknown result type (might be due to invalid IL or missing references)
		try
		{
			string text = srcdir.Substring(srcdir.LastIndexOf("\\") + 1);
			string text2 = desdir + "\\" + text;
			if (desdir.LastIndexOf("\\") == desdir.Length - 1)
			{
				text2 = desdir + text;
			}
			string[] fileSystemEntries = Directory.GetFileSystemEntries(srcdir);
			string[] array = fileSystemEntries;
			foreach (string text3 in array)
			{
				if (Directory.Exists(text3))
				{
					string path = text2 + "\\" + text3.Substring(text3.LastIndexOf("\\") + 1);
					if (!Directory.Exists(path))
					{
						Directory.CreateDirectory(path);
					}
					CopyDirectory(text3, text2);
					continue;
				}
				string text4 = text3.Substring(text3.LastIndexOf("\\") + 1);
				text4 = text2 + "\\" + text4;
				if (!Directory.Exists(text2))
				{
					Directory.CreateDirectory(text2);
				}
				File.Copy(text3, text4);
			}
		}
		catch (Exception ex)
		{
			if (debugFlag)
			{
				MessageBox.Show(ex.Message + "[4]");
			}
		}
	}

	private void CreatMdB(string dbName)
	{
		//IL_0012: Unknown result type (might be due to invalid IL or missing references)
		//IL_0018: Expected Obj, but got Unknown
		//IL_0020: Unknown result type (might be due to invalid IL or missing references)
		//IL_0026: Expected Obj, but got Unknown
		//IL_0039: Unknown result type (might be due to invalid IL or missing references)
		//IL_003f: Expected Obj, but got Unknown
		//IL_004b: Unknown result type (might be due to invalid IL or missing references)
		//IL_0052: Expected Obj, but got Unknown
		string text = "Provider=Microsoft.Jet.OLEDB.4.0;Data Source=" + dbName + ";Jet OLEDB:Database password=megmegmeg;";
		CatalogClass val = new CatalogClass();
		val.Create(text);
		Connection val2 = (Connection)new ConnectionClass();
		((_Connection)val2).Open(text, (string)null, (string)null, -1);
		val.ActiveConnection = val2;
		Table val3 = (Table)new TableClass();
		((_Table)val3).Name = "烧录记录";
		Column val4 = (Column)new ColumnClass();
		((_Column)val4).ParentCatalog = (Catalog)(object)val;
		((_Column)val4).Name = "序号";
		((_Column)val4).Type = (DataTypeEnum)3;
		((_Column)val4).DefinedSize = 9;
		((_Column)val4).Properties[(object)"AutoIncrement"].Value = true;
		((_Table)val3).Columns.Append((object)val4, (DataTypeEnum)3, 9);
		((_Table)val3).Keys.Append((object)"FirstTablePrimaryKey", (KeyTypeEnum)1, (object)val4, (string)null, (string)null);
		((_Table)val3).Columns.Append((object)"文件名", (DataTypeEnum)130, 100);
		((_Table)val3).Columns.Append((object)"MCU型号", (DataTypeEnum)130, 15);
		((_Table)val3).Columns.Append((object)"时间戳", (DataTypeEnum)130, 50);
		((_Table)val3).Columns.Append((object)"剩余次数", (DataTypeEnum)3, 9);
		((_Table)val3).Columns.Append((object)"转换时间", (DataTypeEnum)7, 50);
		val.Tables.Append((object)val3);
		((_Connection)val2).Close();
	}

	private void GetDataMdb(string dbName, out long id, long SearchTimeSp, out int BurnCount, out bool SearchOKFlag)
	{
		//IL_0020: Unknown result type (might be due to invalid IL or missing references)
		//IL_0026: Expected Obj, but got Unknown
		//IL_0033: Unknown result type (might be due to invalid IL or missing references)
		//IL_0039: Expected Obj, but got Unknown
		//IL_0106: Unknown result type (might be due to invalid IL or missing references)
		id = 0L;
		BurnCount = 0;
		SearchOKFlag = false;
		try
		{
			string text = "Provider=Microsoft.Jet.OLEDB.4.0;Data Source=" + dbName + ";Jet OLEDB:Database password=megmegmeg;";
			OleDbConnection val = new OleDbConnection(text);
			((DbConnection)(object)val).Open();
			OleDbCommand val2 = new OleDbCommand("Select * from [烧录记录]", val);
			OleDbDataReader val3 = val2.ExecuteReader();
			while (((DbDataReader)(object)val3).Read())
			{
				if (long.TryParse(((DbDataReader)(object)val3)["序号"].ToString(), out var result) && result > id)
				{
					id = result;
				}
				string s = ((DbDataReader)(object)val3)["时间戳"].ToString();
				if (long.TryParse(s, out var result2) && SearchTimeSp == result2)
				{
					SearchOKFlag = true;
					if (int.TryParse(((DbDataReader)(object)val3)["剩余次数"].ToString(), out var result3))
					{
						BurnCount = result3;
					}
				}
			}
			((DbConnection)(object)val).Close();
			((Component)(object)val2).Dispose();
		}
		catch (Exception ex)
		{
			if (debugFlag)
			{
				MessageBox.Show(ex.Message + "[5]");
			}
		}
	}

	private void InsertDataMdb(string dbName, string FileName, string McuType, string TimeSp, DateTime CreatTime, int BurnCount)
	{
		//IL_00ac: Unknown result type (might be due to invalid IL or missing references)
		//IL_0014: Unknown result type (might be due to invalid IL or missing references)
		//IL_001a: Expected Obj, but got Unknown
		//IL_0086: Unknown result type (might be due to invalid IL or missing references)
		//IL_008c: Expected Obj, but got Unknown
		try
		{
			string text = "Provider=Microsoft.Jet.OLEDB.4.0;Data Source=" + dbName + ";Jet OLEDB:Database password=megmegmeg;";
			OleDbConnection val = new OleDbConnection(text);
			((DbConnection)(object)val).Open();
			OleDbCommand val2 = new OleDbCommand("INSERT INTO [烧录记录] ([文件名],[MCU型号],[时间戳],[剩余次数],[转换时间]) VALUES('" + FileName + "','" + McuType + "','" + TimeSp + "','" + BurnCount + "','" + CreatTime.ToString("yyyy-MM-dd hh:mm:ss") + "')", val);
			((DbCommand)(object)val2).ExecuteNonQuery();
			((DbConnection)(object)val).Close();
			((Component)(object)val2).Dispose();
		}
		catch (Exception ex)
		{
			MessageBox.Show(ex.ToString());
		}
	}

	private void ModDataMdb(string dbName, string TimeSp, int BurnCount)
	{
		//IL_0013: Unknown result type (might be due to invalid IL or missing references)
		//IL_0019: Expected Obj, but got Unknown
		//IL_0052: Unknown result type (might be due to invalid IL or missing references)
		//IL_0058: Expected Obj, but got Unknown
		string text = "Provider=Microsoft.Jet.OLEDB.4.0;Data Source=" + dbName + ";Jet OLEDB:Database password=megmegmeg;";
		OleDbConnection val = new OleDbConnection(text);
		((DbConnection)(object)val).Open();
		OleDbCommand val2 = new OleDbCommand("update [烧录记录] set 剩余次数 = " + BurnCount + " where 时间戳 = '" + TimeSp + "'", val);
		((DbCommand)(object)val2).ExecuteNonQuery();
		((DbConnection)(object)val).Close();
		((Component)(object)val2).Dispose();
	}

	private void DeleteDataMdb(string dbName, string TimeSp)
	{
		//IL_0014: Unknown result type (might be due to invalid IL or missing references)
		//IL_001a: Expected Obj, but got Unknown
		//IL_0032: Unknown result type (might be due to invalid IL or missing references)
		//IL_0038: Expected Obj, but got Unknown
		//IL_006e: Unknown result type (might be due to invalid IL or missing references)
		try
		{
			string text = "Provider=Microsoft.Jet.OLEDB.4.0;Data Source=" + dbName + ";Jet OLEDB:Database password=megmegmeg;";
			OleDbConnection val = new OleDbConnection(text);
			((DbConnection)(object)val).Open();
			OleDbCommand val2 = new OleDbCommand("delete from [烧录记录] where 时间戳 = '" + TimeSp + "'", val);
			((DbCommand)(object)val2).ExecuteNonQuery();
			((DbConnection)(object)val).Close();
			((Component)(object)val2).Dispose();
		}
		catch (Exception ex)
		{
			if (debugFlag)
			{
				MessageBox.Show(ex.Message + "[5]");
			}
		}
	}

	private void UpDataUILanguage()
	{
		//IL_0072: Unknown result type (might be due to invalid IL or missing references)
		try
		{
			ResourceManager rm = new ResourceManager(typeof(MainForm));
			UpDataLanguage(rm);
			if (Settings.Default.LanguageType == 0)
			{
				((Control)ReadUniqueID).Text = "读取ID";
			}
			else
			{
				((Control)ReadUniqueID).Text = "Read UID";
			}
		}
		catch (Exception ex)
		{
			if (debugFlag)
			{
				MessageBox.Show(ex.Message + "[6]");
			}
		}
	}

	private void UpDataLanguage(ResourceManager rm)
	{
		//IL_035c: Unknown result type (might be due to invalid IL or missing references)
		try
		{
			((Control)this).Text = rm.GetString("ProjectText");
			((Control)groupBox1).Text = rm.GetString("LogText");
			((Control)groupBox2).Text = rm.GetString("McuTypeText");
			((Control)groupBox4).Text = rm.GetString("ButtonText");
			((ToolStripItem)ProgressLabel).Text = rm.GetString("ProgressText");
			((ToolStripItem)languageDropButton).Text = rm.GetString("LanguageText");
			((ToolStripItem)ChineseMenuItem).Text = rm.GetString("ChineseText");
			((ToolStripItem)EnglishMenuItem).Text = rm.GetString("EnglishText");
			((Control)loadFileButton).Text = rm.GetString("LoadFile");
			((Control)CleanTextbox).Text = rm.GetString("CleanBoxText");
			((Control)ReadChip).Text = rm.GetString("ReadChipText");
			((Control)CleanChip).Text = rm.GetString("CleanChipText");
			((Control)Remote_Protec).Text = rm.GetString("RemoteProtecText");
			((Control)BurnChip).Text = rm.GetString("BurnChipText");
			ReadSuccessText = rm.GetString("ReadSuccessText");
			CheckSumText = rm.GetString("CheckSum");
			SolutionText = rm.GetString("SolutionText");
			CheckMcuText = rm.GetString("CheckMcuText");
			CheckLineText = rm.GetString("CheckLineText");
			CheckStlinkText = rm.GetString("CheckStlinkText");
			ReadFailText = rm.GetString("ReadFailText");
			CleanMcuSuccessText = rm.GetString("CleanMcuSuccessText");
			CleanMcuFailText = rm.GetString("CleanMcuFailText");
			McuBlank = rm.GetString("McuBlank");
			McuDecryptionSuccessText = rm.GetString("McuDecryptionSuccessText");
			McuDecryptionFailText = rm.GetString("McuDecryptionFailText");
			FileCountText = rm.GetString("FileCountText");
			BurnDataBlankText = rm.GetString("BurnDataBlankText");
			McuNotBlankText = rm.GetString("McuNotBlankText");
			BurnSuccessText = rm.GetString("BurnSuccessText");
			CheckSumFailText = rm.GetString("CheckSumFailText");
			BurnCountText = rm.GetString("BurnCountText");
			BurnFailText = rm.GetString("BurnFailText");
			LoadFileSuccessText = rm.GetString("LoadFileSuccessText");
			FileFormatFailText = rm.GetString("FileFormatFailText");
			CheckFileFormatText = rm.GetString("CheckFileFormatText");
			LookForMeText = rm.GetString("LookForMeText");
			BurnFileOutTimeText = rm.GetString("BurnFileOutTimeText");
			LoadFileFailText = rm.GetString("LoadFileFailText");
			CheckLoadMcuText = rm.GetString("CheckLoadMcuText");
			FileSizeText = rm.GetString("FileSizeText");
			SpaceUseSizeText = rm.GetString("SpaceUseSizeText");
			BurnFileOutTimeTipsText3Day = rm.GetString("BurnFileOutTimeTipsText3Day");
			BurnFileOutTimeTipsText7Day = rm.GetString("BurnFileOutTimeTipsText7Day");
		}
		catch (Exception ex)
		{
			if (debugFlag)
			{
				MessageBox.Show(ex.Message + "[7]");
			}
		}
	}

	private void CleanTextbox_Click(object sender, EventArgs e)
	{
		progressBar1.Value = 100;
		((TextBoxBase)textBox1).Clear();
		progressBar1.Value = 0;
	}

	private void TextBox1AsynchronousAppend(string msg)
	{
		((Control)textBox1).Invoke((Delegate)(Action)(() =>
		{
			((TextBoxBase)textBox1).AppendText(msg);
		}));
	}

	private void SetpProgressBar(int i)
	{
		//IL_001d: Unknown result type (might be due to invalid IL or missing references)
		//IL_0027: Expected Obj, but got Unknown
		((Control)this).Invoke((Delegate)(MethodInvoker)(() =>
		{
			progressBar1.Value = i;
		}));
	}

	private void ReadChip_Click(object sender, EventArgs e)
	{
		//IL_008a: Unknown result type (might be due to invalid IL or missing references)
		//IL_00e1: Unknown result type (might be due to invalid IL or missing references)
		//IL_012d: Unknown result type (might be due to invalid IL or missing references)
		//IL_06a3: Unknown result type (might be due to invalid IL or missing references)
		//IL_068c: Unknown result type (might be due to invalid IL or missing references)
		//IL_04eb: Unknown result type (might be due to invalid IL or missing references)
		//IL_050a: Unknown result type (might be due to invalid IL or missing references)
		//IL_0529: Unknown result type (might be due to invalid IL or missing references)
		//IL_0548: Unknown result type (might be due to invalid IL or missing references)
		//IL_0567: Unknown result type (might be due to invalid IL or missing references)
		//IL_0615: Unknown result type (might be due to invalid IL or missing references)
		//IL_0586: Unknown result type (might be due to invalid IL or missing references)
		//IL_05a5: Unknown result type (might be due to invalid IL or missing references)
		//IL_05c1: Unknown result type (might be due to invalid IL or missing references)
		//IL_05dd: Unknown result type (might be due to invalid IL or missing references)
		//IL_05f9: Unknown result type (might be due to invalid IL or missing references)
		//IL_0354: Unknown result type (might be due to invalid IL or missing references)
		//IL_0373: Unknown result type (might be due to invalid IL or missing references)
		//IL_0392: Unknown result type (might be due to invalid IL or missing references)
		//IL_03b1: Unknown result type (might be due to invalid IL or missing references)
		//IL_03d0: Unknown result type (might be due to invalid IL or missing references)
		//IL_047e: Unknown result type (might be due to invalid IL or missing references)
		//IL_03ef: Unknown result type (might be due to invalid IL or missing references)
		//IL_040e: Unknown result type (might be due to invalid IL or missing references)
		//IL_042a: Unknown result type (might be due to invalid IL or missing references)
		//IL_0446: Unknown result type (might be due to invalid IL or missing references)
		//IL_0462: Unknown result type (might be due to invalid IL or missing references)
		//IL_09e7: Unknown result type (might be due to invalid IL or missing references)
		//IL_0a73: Unknown result type (might be due to invalid IL or missing references)
		//IL_088e: Unknown result type (might be due to invalid IL or missing references)
		//IL_0877: Unknown result type (might be due to invalid IL or missing references)
		//IL_0e9f: Unknown result type (might be due to invalid IL or missing references)
		//IL_0fa7: Unknown result type (might be due to invalid IL or missing references)
		//IL_0c29: Unknown result type (might be due to invalid IL or missing references)
		//IL_0d3a: Unknown result type (might be due to invalid IL or missing references)
		if (burnTimer != null)
		{
			burnTimer.Stop();
		}
		burnTimer = new System.Timers.Timer(10000.0);
		burnTimer.AutoReset = false;
		burnTimer.Elapsed += (object s, ElapsedEventArgs ev) =>
		{
			Read_enable = false;
			burnTimer.Stop();
			burnTimer.Dispose();
		};
		burnTimer.Start();
		StreamWriter streamWriter = null;
		Read_enable = true;
		if (StrburntoosName == "")
		{
			MessageBox.Show("获取烧录器中，请稍后再试\r\nGet the burner, please try again later\r\n", "Running", (MessageBoxButtons)0, (MessageBoxIcon)64);
			return;
		}
		if (((Control)ChipType).Text.Contains("SC"))
		{
			string text = "";
			if (LoadFilePath == null && !HexLoadFlag)
			{
				MessageBox.Show("未加载烧录文件，请加载后再试\r\nThe burning file is not loaded, please try again after loading\r\n", "No Find", (MessageBoxButtons)0, (MessageBoxIcon)64);
				return;
			}
			LoadMegFile(LoadFilePath, FirstFlag: false);
			ScChipType = ((Control)ChipType).Text;
			if (SocprjPath.Length < 3)
			{
				MessageBox.Show("未加载烧录文件，请加载后再试\r\nThe burning file is not loaded, please try again after loading\r\n", "No Find", (MessageBoxButtons)0, (MessageBoxIcon)64);
			}
			string text2 = SocprjPath.Substring(SocprjPath.Length - 3, 3);
			if (SocprjPath != SocProgrampath)
			{
				if (text2 == "prj")
				{
					File.Copy(SocprjPath, SocProgrampath, overwrite: true);
				}
				Thread thread = new Thread(() =>
				{
					ScRead();
				});
				thread.IsBackground = true;
				thread.Start();
			}
			return;
		}
		if (((Control)ChipType).Text.Contains("24C"))
		{
			ReadBin();
			return;
		}
		if (((Control)ChipType).Text.Contains("R5F") || ((Control)ChipType).Text.Contains("R7F") || ((Control)ChipType).Text.Contains("Rx"))
		{
			progressBar1.Value = 30;
			EZCUBE2.Instance.InformationProc(RFP_InformationProc);
			EZCUBE2.Instance.McuChecksum = 0u;
			EZCUBE2.Instance.checksum[0] = 0u;
			EZCUBE2.Instance.checksum[1] = 0u;
			EZCUBE2.Instance.ErrorCode = EZCUBE2.Instance.ReadChecksum(AppDomain.CurrentDomain.BaseDirectory + "DriverInterface\\EZCUBE2\\" + ((Control)ChipType).Text + ".fcf", StrburntoosName, StrburnCom);
			progressBar1.Value = 0;
			if (EZCUBE2.Instance.ErrorCode != 0)
			{
				if (Settings.Default.LanguageType == 0)
				{
					switch (EZCUBE2.Instance.ErrorCode)
					{
					case 1u:
						MessageBox.Show("烧录器打开失败", EZCUBE2.Instance.ErrorCode.ToString());
						break;
					case 2u:
						MessageBox.Show("烧录器加载fcf配置失败", EZCUBE2.Instance.ErrorCode.ToString());
						break;
					case 3u:
						MessageBox.Show("烧录器无法连接到芯片，请检查线序", EZCUBE2.Instance.ErrorCode.ToString());
						break;
					case 4u:
						MessageBox.Show("烧录器擦除芯片失败", EZCUBE2.Instance.ErrorCode.ToString());
						break;
					case 5u:
						MessageBox.Show("烧录器写入芯片失败", EZCUBE2.Instance.ErrorCode.ToString());
						break;
					case 7u:
						MessageBox.Show("烧录器读取校验码失败", EZCUBE2.Instance.ErrorCode.ToString());
						break;
					case 8u:
						MessageBox.Show("烧录器读取片内EE校验码失败", EZCUBE2.Instance.ErrorCode.ToString());
						break;
					case 9u:
						MessageBox.Show("主程序校验失败", EZCUBE2.Instance.ErrorCode.ToString());
						break;
					case 10u:
						MessageBox.Show("片内EE校验失败", EZCUBE2.Instance.ErrorCode.ToString());
						break;
					case 11u:
						MessageBox.Show("烧录文件校验码为空", EZCUBE2.Instance.ErrorCode.ToString());
						break;
					default:
						MessageBox.Show("烧录器未知错误", EZCUBE2.Instance.ErrorCode.ToString());
						break;
					}
				}
				else
				{
					switch (EZCUBE2.Instance.ErrorCode)
					{
					case 1u:
						MessageBox.Show("Burner failed to open", EZCUBE2.Instance.ErrorCode.ToString());
						break;
					case 2u:
						MessageBox.Show("The writer failed to load the fcf configuration", EZCUBE2.Instance.ErrorCode.ToString());
						break;
					case 3u:
						MessageBox.Show("The writer cannot be connected to the chip, please check the wiring sequence", EZCUBE2.Instance.ErrorCode.ToString());
						break;
					case 4u:
						MessageBox.Show("The writer failed to erase the chip", EZCUBE2.Instance.ErrorCode.ToString());
						break;
					case 5u:
						MessageBox.Show("The writer failed to write the chip", EZCUBE2.Instance.ErrorCode.ToString());
						break;
					case 7u:
						MessageBox.Show("The writer failed to read the verification code", EZCUBE2.Instance.ErrorCode.ToString());
						break;
					case 8u:
						MessageBox.Show("The writer failed to read the on-chip EE check code", EZCUBE2.Instance.ErrorCode.ToString());
						break;
					case 9u:
						MessageBox.Show("Main program verification failed", EZCUBE2.Instance.ErrorCode.ToString());
						break;
					case 10u:
						MessageBox.Show("On-chip EE verification failed", EZCUBE2.Instance.ErrorCode.ToString());
						break;
					case 11u:
						MessageBox.Show("Burning file check code is empty", EZCUBE2.Instance.ErrorCode.ToString());
						break;
					default:
						MessageBox.Show("Unknown error of burner", EZCUBE2.Instance.ErrorCode.ToString());
						break;
					}
				}
			}
			ShowRfpChecksumResult(EZCUBE2.Instance.ErrorCode != 0);
			return;
		}
		if (((Control)ChipType).Text.Contains("TMS"))
		{
			if (DspBurnIndex != 0)
			{
				if (Settings.Default.LanguageType == 0)
				{
					MessageBox.Show("请勿重复点击", "DSP正在读取", (MessageBoxButtons)0, (MessageBoxIcon)16);
				}
				else
				{
					MessageBox.Show("Do not click repeatedly", "DSP is reading", (MessageBoxButtons)0, (MessageBoxIcon)16);
				}
			}
			else
			{
				ReadDspFlag = 1;
				ReadHexDsp();
			}
			return;
		}
		if (((Control)ChipType).Text.Contains("HXS") || ((Control)ChipType).Text.Contains("EDC") || ((Control)ChipType).Text.Contains("EDD"))
		{
			ReadDspFlag = 1;
			string text3 = "C:\\\\\\Ccs_base_test\\\\\\test.bin";
			string text4 = "C:\\\\\\Ccs_base_test\\\\\\openocd\\\\\\bin\\\\\\read_chip.bin";
			string text5 = "C:\\\\\\Ccs_base_test\\\\\\openocd\\\\\\\\bin\\\\\\openocd.exe ";
			string text6 = "-f \"C:\\\\\\Ccs_base_test\\\\\\openocd\\\\\\bin\\\\\\haawkingC.log\" ";
			string text7 = "-u \"ffffffff.4D7FFFFF.ffffffff.ffffffff.ffffffff.1F7FFFFF.ffffffff.ffffffff\" ";
			if (((Control)ChipType).Text.Contains("28027"))
			{
				text7 = "-u \"ffffffff.ffffffff.ffffffff.ffffffff\" ";
				text6 = ((!(StrburntoosName == "XDS110")) ? "-f \"C:\\\\\\Ccs_base_test\\\\\\openocd\\\\\\bin\\\\\\haawking027H\" " : "-f \"C:\\\\\\Ccs_base_test\\\\\\openocd\\\\\\bin\\\\\\haawking.log\" ");
			}
			if (((Control)ChipType).Text.Contains("00137"))
			{
				text6 = ((!(StrburntoosName == "XDS110")) ? "-f \"C:\\\\\\Ccs_base_test\\\\\\openocd\\\\\\bin\\\\\\hxs320f2800137_ede.cfg\" " : "-f \"C:\\\\\\Ccs_base_test\\\\\\openocd\\\\\\bin\\\\\\hxs320f2800137_ede_XDS.cfg\" ");
				text7 = "-u \"fffffff.4D7FFFFF.ffffffff.ffffffff.ffffffff.1F7FFFFF.ffffffff.ffffffff\" -a \"ffffffff.ffffffff.ffffffff.ffffffff\" ";
			}
			if (((Control)ChipType).Text.Contains("EDD"))
			{
				text6 = ((!(StrburntoosName == "XDS110")) ? "-f \"C:\\\\\\Ccs_base_test\\\\\\openocd\\\\\\bin\\\\\\haawkingEDD_DAP.log\" " : "-f \"C:\\\\\\Ccs_base_test\\\\\\openocd\\\\\\bin\\\\\\haawkingEDD_XDS.log\" ");
			}
			else if (((Control)ChipType).Text.Contains("EDC") && StrburntoosName == "XDS110")
			{
				if (Settings.Default.LanguageType == 0)
				{
					MessageBox.Show("需使用昊芯烧录器", "XDS110不支持EDC芯片", (MessageBoxButtons)0, (MessageBoxIcon)16);
				}
				else
				{
					MessageBox.Show("Need to use HXS programmer", "XDS110 not support EDC chips", (MessageBoxButtons)0, (MessageBoxIcon)16);
				}
				return;
			}
			string text8 = "-c \"reset halt\" ";
			string text9 = null;
			if (((Control)ChipType).Text.Contains("EDC"))
			{
				text9 = "-c \"hxs320f2800137_edc cumulative_sum 0 0x600000 0x40000\" -c \" halt\" -c \" reg pc 0x600000\" -c \" poll off\" -c \"  riscv dmi_write 0x10 0x50000001\" -c \" exit\" ";
			}
			else if (((Control)ChipType).Text.Contains("EDD"))
			{
				text9 = "-c \"hxs320f280025c_edd cumulative_sum 0 0x600000 0x40000\" -c \" halt\" -c \" reg pc 0x600000\" -c \" poll off\" -c \"  riscv dmi_write 0x10 0x50000001\" -c \" exit\" ";
			}
			else if (((Control)ChipType).Text.Contains("2800137EDE"))
			{
				text9 = "-c \"hxs320f2800137_ede cumulative_sum 0 0x600000 0x40000\" -c \" halt\" -c \" reg pc 0x600000\" -c \" poll off\" -c \"  riscv dmi_write 0x10 0x50000001\" -c \" exit\" ";
			}
			else if (((Control)ChipType).Text.Contains("28027"))
			{
				text9 = "-c \"hxs320f28027_ecd cumulative_sum 0 0x7C0000  0x20000\" -c \" halt\" -c \" reg pc 0x7C0000\" -c \" poll off\" -c \"  riscv dmi_write 0x10 0x50000001\" -c \" exit\" ";
			}
			streamWriter = new StreamWriter("c:\\Ccs_base_test\\2.bat");
			SetFile = text5 + text6 + text7 + text8 + text9;
			streamWriter.WriteLine(SetFile);
			streamWriter.Close();
			watch.Reset();
			watch.Start();
			RealAction("c:\\Ccs_base_test\\2.bat", null);
			return;
		}
		if (((Control)ChipType).Text.Contains("BAT32G137GH"))
		{
			if (StrburntoosName != "JLINK")
			{
				MessageBox.Show("请连接JLink烧录器重试！Please reconnect the JLink programmer and try again!");
				return;
			}
			((TextBoxBase)textBox1).AppendText(DateTime.Now.ToString() + "\r\n");
			progressBar1.Value = 30;
			RealAction("C:\\Ccs_base_test\\jlinkburn\\JFlash.exe ", "C:\\Ccs_base_test\\jlinkburn\\BAT32G137_Read.bin");
			return;
		}
		if (((Control)ChipType).Text.Contains("BAT32G135"))
		{
			if (StrburntoosName != "JLINK")
			{
				MessageBox.Show("请连接JLink烧录器重试！Please reconnect the JLink programmer and try again!");
				return;
			}
			((TextBoxBase)textBox1).AppendText(DateTime.Now.ToString() + "\r\n");
			progressBar1.Value = 30;
			RealAction("C:\\Ccs_base_test\\jlinkburn\\JFlash.exe ", "C:\\Ccs_base_test\\jlinkburn\\BAT32G135_Read.bin");
			return;
		}
		if (((Control)ChipType).Text.Contains("LKS32MC07"))
		{
			((TextBoxBase)textBox1).AppendText(DateTime.Now.ToString() + "\r\n");
			progressBar1.Value = 30;
			watch.Reset();
			watch.Start();
			lksIsReadAction = true;
			Connect_Error = false;
			DeleteLksReadbackFiles();
			RealAction("C:\\Ccs_base_test\\jlinkburn\\JFlash.exe ", "C:\\Ccs_base_test\\jlinkburn\\LKS32MC07x_Read.bin");
			return;
		}
		if (((Control)ChipType).Text.Contains("ES8H0384"))
		{
			((TextBoxBase)textBox1).AppendText(DateTime.Now.ToString() + "\r\n");
			((TextBoxBase)textBox1).AppendText("Reading...\r\n");
			string chiptype = ((StrburntoosName == "ES Pro") ? "ES8H0384FLLP-M" : "ES8H0384FLLP");
			EsBurn esBurn = new EsBurn(this);
			esBurn.Read(chiptype);
			return;
		}
		if (((Control)ChipType).Text.Contains("FS9236AS"))
		{
			if (LoadFilePath == null && !HexLoadFlag)
			{
				MessageBox.Show("未加载烧录文件，请加载后再试\r\nThe burning file is not loaded, please try again after loading", "No Find", (MessageBoxButtons)0, (MessageBoxIcon)64);
				return;
			}
			((TextBoxBase)textBox1).AppendText(DateTime.Now.ToString() + "\r\n");
			((TextBoxBase)textBox1).AppendText("Reading...\r\n");
			progressBar1.Value = 30;
			ProgressValue = 30;
			if (LoadFilePath != null)
			{
				LoadMegFile(LoadFilePath, FirstFlag: false);
			}
			ReadFs9236Bin();
			return;
		}
		if (((Control)ChipType).Text.Contains("FU6562T"))
		{
			if (LoadFilePath == null || LoadFilePath[0] == null || !File.Exists(LoadFilePath[0]))
			{
				string text10 = ((Settings.Default.LanguageType == 0) ? "未加载烧录文件，请先加载文件后再读取" : "No burn file loaded. Please load a file before reading");
				((TextBoxBase)textBox1).AppendText(text10 + "\r\n");
				MessageBox.Show(text10, BurnFailText, (MessageBoxButtons)0, (MessageBoxIcon)16);
				progressBar1.Value = 0;
				ProgressValue = 0;
			}
			else
			{
				((TextBoxBase)textBox1).AppendText(DateTime.Now.ToString() + "\r\n");
				((TextBoxBase)textBox1).AppendText("Reading...\r\n");
				progressBar1.Value = 30;
				ProgressValue = 30;
				LoadMegFile(LoadFilePath, FirstFlag: false);
				ReadFu6562Crc();
			}
			return;
		}
		progressBar1.Value = 30;
		stlink.GetIdFunc("PROGRAM MEMORY");
		if (stlink.ReadAllFunc() != 1)
		{
			stlink.CloseComFunc();
			((TextBoxBase)textBox1).AppendText("PROGRAM MEMORY ReadAll failed>> :" + this.MemSum);
			((TextBoxBase)textBox1).AppendText(McuNotBlankText + "\r\n");
			((TextBoxBase)textBox1).ScrollToCaret();
			MessageBox.Show(SolutionText + ":\n1." + CheckMcuText + "\n2." + CheckLineText + "\n3." + CheckStlinkText, ReadFailText, (MessageBoxButtons)0, (MessageBoxIcon)32);
			progressBar1.Value = 0;
			PopupBoxFlag = false;
			return;
		}
		stlink.CheckSumFunc(ref FileSum, ref this.MemSum);
		stlink.GetIdFunc("DATA MEMORY");
		if (stlink.ReadAllFunc() != 1)
		{
			stlink.CloseComFunc();
			((TextBoxBase)textBox1).AppendText("DATA MEMORY ReadAll failed>> :" + this.MemSum);
			((TextBoxBase)textBox1).AppendText(McuNotBlankText + "\r\n");
			((TextBoxBase)textBox1).ScrollToCaret();
			MessageBox.Show(SolutionText + ":\n1." + CheckMcuText + "\n2." + CheckLineText + "\n3." + CheckStlinkText, ReadFailText, (MessageBoxButtons)0, (MessageBoxIcon)32);
			progressBar1.Value = 0;
			PopupBoxFlag = false;
			return;
		}
		int MemSum = -1;
		stlink.CheckSumFunc(ref FileSum, ref MemSum);
		((TextBoxBase)textBox1).AppendText(DateTime.Now.ToString() + "\r\n");
		((TextBoxBase)textBox1).AppendText(BurnSuccessText + " " + CheckSumText + "ST:0x" + this.MemSum.ToString("X") + " InEE:0x" + MemSum.ToString("X") + "\r\n");
		for (int num = 0; num < 30; num++)
		{
			((TextBoxBase)textBox1).AppendText("-.");
		}
		((TextBoxBase)textBox1).AppendText("\r\n");
		((TextBoxBase)textBox1).ScrollToCaret();
		stlink.CloseComFunc();
		progressBar1.Value = 0;
	}

	private void BurnChip_Click(object sender, EventArgs e)
	{
		//IL_0105: Unknown result type (might be due to invalid IL or missing references)
		//IL_0136: Unknown result type (might be due to invalid IL or missing references)
		//IL_05bf: Unknown result type (might be due to invalid IL or missing references)
		//IL_05a8: Unknown result type (might be due to invalid IL or missing references)
		//IL_0374: Unknown result type (might be due to invalid IL or missing references)
		//IL_035d: Unknown result type (might be due to invalid IL or missing references)
		//IL_0535: Unknown result type (might be due to invalid IL or missing references)
		//IL_0688: Unknown result type (might be due to invalid IL or missing references)
		//IL_042d: Unknown result type (might be due to invalid IL or missing references)
		//IL_0803: Unknown result type (might be due to invalid IL or missing references)
		//IL_06de: Unknown result type (might be due to invalid IL or missing references)
		//IL_0ceb: Unknown result type (might be due to invalid IL or missing references)
		//IL_07e8: Unknown result type (might be due to invalid IL or missing references)
		//IL_07d1: Unknown result type (might be due to invalid IL or missing references)
		//IL_0edf: Unknown result type (might be due to invalid IL or missing references)
		//IL_0ec8: Unknown result type (might be due to invalid IL or missing references)
		//IL_0f8a: Unknown result type (might be due to invalid IL or missing references)
		//IL_0f73: Unknown result type (might be due to invalid IL or missing references)
		//IL_0b8c: Unknown result type (might be due to invalid IL or missing references)
		//IL_0bab: Unknown result type (might be due to invalid IL or missing references)
		//IL_0bca: Unknown result type (might be due to invalid IL or missing references)
		//IL_0be9: Unknown result type (might be due to invalid IL or missing references)
		//IL_0c08: Unknown result type (might be due to invalid IL or missing references)
		//IL_0cb6: Unknown result type (might be due to invalid IL or missing references)
		//IL_0c27: Unknown result type (might be due to invalid IL or missing references)
		//IL_0c46: Unknown result type (might be due to invalid IL or missing references)
		//IL_0c62: Unknown result type (might be due to invalid IL or missing references)
		//IL_0c7e: Unknown result type (might be due to invalid IL or missing references)
		//IL_0c9a: Unknown result type (might be due to invalid IL or missing references)
		//IL_09f5: Unknown result type (might be due to invalid IL or missing references)
		//IL_0a14: Unknown result type (might be due to invalid IL or missing references)
		//IL_0a33: Unknown result type (might be due to invalid IL or missing references)
		//IL_0a52: Unknown result type (might be due to invalid IL or missing references)
		//IL_0a71: Unknown result type (might be due to invalid IL or missing references)
		//IL_0b1f: Unknown result type (might be due to invalid IL or missing references)
		//IL_0a90: Unknown result type (might be due to invalid IL or missing references)
		//IL_0aaf: Unknown result type (might be due to invalid IL or missing references)
		//IL_0acb: Unknown result type (might be due to invalid IL or missing references)
		//IL_0ae7: Unknown result type (might be due to invalid IL or missing references)
		//IL_0b03: Unknown result type (might be due to invalid IL or missing references)
		//IL_1128: Unknown result type (might be due to invalid IL or missing references)
		//IL_1048: Unknown result type (might be due to invalid IL or missing references)
		//IL_11fa: Unknown result type (might be due to invalid IL or missing references)
		//IL_129d: Unknown result type (might be due to invalid IL or missing references)
		//IL_1342: Unknown result type (might be due to invalid IL or missing references)
		//IL_13fb: Unknown result type (might be due to invalid IL or missing references)
		//IL_14bd: Unknown result type (might be due to invalid IL or missing references)
		//IL_1562: Unknown result type (might be due to invalid IL or missing references)
		//IL_161b: Unknown result type (might be due to invalid IL or missing references)
		//IL_16dd: Unknown result type (might be due to invalid IL or missing references)
		//IL_1782: Unknown result type (might be due to invalid IL or missing references)
		//IL_1cf2: Unknown result type (might be due to invalid IL or missing references)
		//IL_196d: Unknown result type (might be due to invalid IL or missing references)
		//IL_1a04: Unknown result type (might be due to invalid IL or missing references)
		//IL_18b9: Unknown result type (might be due to invalid IL or missing references)
		//IL_1a9d: Unknown result type (might be due to invalid IL or missing references)
		//IL_1cd8: Unknown result type (might be due to invalid IL or missing references)
		//IL_1ca5: Unknown result type (might be due to invalid IL or missing references)
		if (burnTimer != null)
		{
			burnTimer.Stop();
		}
		bool flag = ((Control)ChipType).Text.Contains("HXS") || ((Control)ChipType).Text.Contains("EDC") || ((Control)ChipType).Text.Contains("EDD");
		burnTimer = new System.Timers.Timer(flag ? 60000 : 20000);
		burnTimer = new System.Timers.Timer(flag ? 60000 : 20000);
		burnTimer.AutoReset = false;
		burnTimer.Elapsed += (object s, ElapsedEventArgs ev) =>
		{
			BurnRunFlag = false;
			burnTimer.Stop();
			burnTimer.Dispose();
		};
		burnTimer.Start();
		BurnRunFlag = true;
		ChipType_DataUpdate();
		progressBar1.Value = 0;
		if (StrburntoosName == "")
		{
			MessageBox.Show("获取烧录器中，请稍后再试\r\nGet the burner, please try again later\r\n", "Running", (MessageBoxButtons)0, (MessageBoxIcon)64);
			return;
		}
		if (LoadFilePath == null && !HexLoadFlag)
		{
			MessageBox.Show("未加载烧录文件，请加载后再试\r\nThe burning file is not loaded, please try again after loading\r\n", "No Find", (MessageBoxButtons)0, (MessageBoxIcon)64);
			return;
		}
		if (((Control)ChipType).Text.Contains("ES") || ((Control)ChipType).Text.Contains("FS030"))
		{
			EsBurn.ProTiming = StrburntoosName == "ES Pro";
			EsBurn esBurn = new EsBurn(this);
			if (LoadFilePath[0].Contains("meg"))
			{
				LoadMegFile(LoadFilePath, FirstFlag: false);
				EsBurn.xml_path = "C:\\Ccs_base_test\\ESburn.xml";
			}
			else if (LoadFilePath[0].Contains("xml"))
			{
				EsBurn.xml_path = LoadFilePath[0];
			}
			esBurn.Burn();
			return;
		}
		if (((Control)ChipType).Text.Contains("SWM221"))
		{
			string text = "";
			string text2 = "";
			Console.WriteLine(LoadFilePath[0].Substring(LoadFilePath[0].Length - 3, 3).ToUpper());
			if (LoadFilePath[0].Substring(LoadFilePath[0].Length - 3, 3).ToUpper() == "MEG" && ((Control)ChipType).Text == "SWM221xB")
			{
				progressBar1.Value = 10;
				SWMburnTwice = 0;
				RealAction("C:\\Ccs_base_test\\SWM\\burn3.bat", null);
				return;
			}
		}
		else if (McuTypeIndex == 5)
		{
			string text3 = ((SocprjPath.Length >= 3) ? SocprjPath.Substring(SocprjPath.Length - 3).ToLower() : "");
			if (text3 != "prj" && text3 != "meg")
			{
				if (Settings.Default.LanguageType == 0)
				{
					MessageBox.Show("SC系列芯片需要加载 .prj 工程文件或 .MEG 文件后再烧录。", "未加载工程文件", (MessageBoxButtons)0, (MessageBoxIcon)16);
				}
				else
				{
					MessageBox.Show("SC series chips require a .prj project file or .MEG file before burning.", "No Project File", (MessageBoxButtons)0, (MessageBoxIcon)16);
				}
				return;
			}
			if (Settings.Default.UserCount != 0 || HexLoadFlag || LoadFilePath[0].Substring(LoadFilePath[0].Length - 6, 6).Contains("socprj"))
			{
				LoadMegFile(LoadFilePath, FirstFlag: false);
				if (Settings.Default.UserCount == 0 && !HexLoadFlag && !LoadFilePath[0].Substring(LoadFilePath[0].Length - 6, 6).Contains("socprj"))
				{
					MessageBox.Show(BurnCountText, BurnFailText, (MessageBoxButtons)0, (MessageBoxIcon)16);
					return;
				}
				string text4 = SocprjPath.Substring(SocprjPath.Length - 3, 3);
				if (Settings.Default.LanguageType == 0)
				{
					((TextBoxBase)textBox1).AppendText("\r\n赛元微芯片烧录开始...");
				}
				else
				{
					((TextBoxBase)textBox1).AppendText("\r\nSC microchip burning starts...");
				}
				ScChipType = ((Control)ChipType).Text;
				if (SocprjPath != SocProgrampath)
				{
					if (text4 == "prj")
					{
						File.Copy(SocprjPath, SocProgrampath, overwrite: true);
					}
					string mcutpye = ((Control)ChipType).Text;
					Thread thread = new Thread(() =>
					{
						Scburn(mcutpye);
					});
					thread.IsBackground = true;
					thread.Start();
				}
				return;
			}
			MessageBox.Show(BurnCountText, BurnFailText, (MessageBoxButtons)0, (MessageBoxIcon)16);
		}
		else
		{
			if (McuTypeIndex == 3)
			{
				BurnBin();
				return;
			}
			if (McuTypeIndex == 2 && HexLoadFlag)
			{
				if (DspBurnIndex != 0)
				{
					if (Settings.Default.LanguageType == 0)
					{
						MessageBox.Show("请勿重复点击", "DSP正在烧录", (MessageBoxButtons)0, (MessageBoxIcon)16);
					}
					else
					{
						MessageBox.Show("Do not click repeatedly", "DSP is burning", (MessageBoxButtons)0, (MessageBoxIcon)16);
					}
				}
				else
				{
					LoadMegFile(LoadFilePath, FirstFlag: false);
					BurnDspHex();
				}
				return;
			}
		}
		if (McuTypeIndex == 1 && HexLoadFlag && ((Control)ChipType).Text.Contains("STM32"))
		{
			BurnSTM32Hex();
		}
		else if (((Control)ChipType).Text.Contains("HXS") || ((Control)ChipType).Text.Contains("EDC") || ((Control)ChipType).Text.Contains("EDD"))
		{
			if (IsBurnProcRunning())
			{
				MessageBox.Show("上一片正在烧录，请稍候", "DSP正在烧录", (MessageBoxButtons)0, (MessageBoxIcon)48);
				return;
			}
			HxsTryCnt = 0;
			if (Settings.Default.UserCount != 0 || HexLoadFlag)
			{
				LoadMegFile(LoadFilePath, FirstFlag: false);
				BurnDspHex();
			}
			else
			{
				MessageBox.Show(BurnCountText, BurnFailText, (MessageBoxButtons)0, (MessageBoxIcon)16);
			}
		}
		else if (((Control)ChipType).Text.Contains("LKS"))
		{
			if (Settings.Default.UserCount != 0 || HexLoadFlag || BinLoadFlag)
			{
				LoadMegFile(LoadFilePath, FirstFlag: false);
				if (StrburntoosName == "JLINK" && ((Control)ChipType).Text.Contains("LKS32MC07"))
				{
					watch.Reset();
					watch.Start();
					Burn_Jlink("LKS32MC07");
				}
				else if (StrburntoosName != "JLINK")
				{
					if (Settings.Default.LanguageType == 0)
					{
						MessageBox.Show("LKS芯片请选择J-Link烧录器", "提示", (MessageBoxButtons)0, (MessageBoxIcon)16);
					}
					else
					{
						MessageBox.Show("Please select J-Link for LKS chip", "Tip", (MessageBoxButtons)0, (MessageBoxIcon)16);
					}
				}
			}
			else
			{
				MessageBox.Show(BurnCountText, BurnFailText, (MessageBoxButtons)0, (MessageBoxIcon)16);
			}
		}
		else if (((Control)ChipType).Text.Contains("R5F") || ((Control)ChipType).Text.Contains("R7F") || ((Control)ChipType).Text.Contains("Rx"))
		{
			if (Settings.Default.UserCount != 0 || HexLoadFlag)
			{
				LoadMegFile(LoadFilePath, FirstFlag: false);
				if (StrburntoosName == "JLINK" && ((Control)ChipType).Text == "Rx23T5")
				{
					watch.Reset();
					watch.Start();
					Burn_Jlink("R5F523T5");
					return;
				}
				EZCUBE2.Instance.InformationProc(RFP_InformationProc);
				EZCUBE2.Instance.McuChecksum = 0u;
				EZCUBE2.Instance.checksum[0] = 0u;
				EZCUBE2.Instance.checksum[1] = 0u;
				EZCUBE2.Instance.ErrorCode = EZCUBE2.Instance.Burn(AppDomain.CurrentDomain.BaseDirectory + "DriverInterface\\EZCUBE2\\" + ((Control)ChipType).Text + ".fcf", StrburntoosName, StrburnCom);
				if (EZCUBE2.Instance.ErrorCode != 0)
				{
					if (Settings.Default.LanguageType == 0)
					{
						switch (EZCUBE2.Instance.ErrorCode)
						{
						case 1u:
							MessageBox.Show("烧录器打开失败", EZCUBE2.Instance.ErrorCode.ToString());
							break;
						case 2u:
							MessageBox.Show("烧录器加载fcf配置失败", EZCUBE2.Instance.ErrorCode.ToString());
							break;
						case 3u:
							MessageBox.Show("烧录器无法连接到芯片，请检查线序", EZCUBE2.Instance.ErrorCode.ToString());
							break;
						case 4u:
							MessageBox.Show("烧录器擦除芯片失败", EZCUBE2.Instance.ErrorCode.ToString());
							break;
						case 5u:
							MessageBox.Show("烧录器写入芯片失败", EZCUBE2.Instance.ErrorCode.ToString());
							break;
						case 7u:
							MessageBox.Show("烧录器读取校验码失败", EZCUBE2.Instance.ErrorCode.ToString());
							break;
						case 8u:
							MessageBox.Show("烧录器读取片内EE校验码失败", EZCUBE2.Instance.ErrorCode.ToString());
							break;
						case 9u:
							MessageBox.Show("主程序校验失败", EZCUBE2.Instance.ErrorCode.ToString());
							break;
						case 10u:
							MessageBox.Show("EE校验失败", EZCUBE2.Instance.ErrorCode.ToString());
							break;
						case 11u:
							MessageBox.Show("烧录文件检查值为空", EZCUBE2.Instance.ErrorCode.ToString());
							break;
						default:
							MessageBox.Show("烧录器未知错误", EZCUBE2.Instance.ErrorCode.ToString());
							break;
						}
					}
					else
					{
						switch (EZCUBE2.Instance.ErrorCode)
						{
						case 1u:
							MessageBox.Show("Burner failed to open", EZCUBE2.Instance.ErrorCode.ToString());
							break;
						case 2u:
							MessageBox.Show("The writer failed to load the fcf configuration", EZCUBE2.Instance.ErrorCode.ToString());
							break;
						case 3u:
							MessageBox.Show("The writer cannot be connected to the chip, please check the wiring sequence", EZCUBE2.Instance.ErrorCode.ToString());
							break;
						case 4u:
							MessageBox.Show("The writer failed to erase the chip", EZCUBE2.Instance.ErrorCode.ToString());
							break;
						case 5u:
							MessageBox.Show("The writer failed to write the chip", EZCUBE2.Instance.ErrorCode.ToString());
							break;
						case 7u:
							MessageBox.Show("The writer failed to read the verification code", EZCUBE2.Instance.ErrorCode.ToString());
							break;
						case 8u:
							MessageBox.Show("The writer failed to read the on-chip EE check code", EZCUBE2.Instance.ErrorCode.ToString());
							break;
						case 9u:
							MessageBox.Show("Main program verification failed", EZCUBE2.Instance.ErrorCode.ToString());
							break;
						case 10u:
							MessageBox.Show("On-chip EE verification failed", EZCUBE2.Instance.ErrorCode.ToString());
							break;
						case 11u:
							MessageBox.Show("Burning file check code is empty", EZCUBE2.Instance.ErrorCode.ToString());
							break;
						default:
							MessageBox.Show("Unknown error of burner", EZCUBE2.Instance.ErrorCode.ToString());
							break;
						}
					}
				}
				ShowRfpChecksumResult(EZCUBE2.Instance.ErrorCode != 0);
			}
			else
			{
				MessageBox.Show(BurnCountText, BurnFailText, (MessageBoxButtons)0, (MessageBoxIcon)16);
			}
		}
		else if (((Control)ChipType).Text.Contains("FS9236AS"))
		{
			if (Settings.Default.UserCount != 0 || HexLoadFlag)
			{
				watch.Reset();
				watch.Start();
				LoadMegFile(LoadFilePath, FirstFlag: false);
				BurnFs9236Bin();
			}
		}
		else if (((Control)ChipType).Text.Contains("FU") || ((Control)ChipType).Text.Contains("FR") || ((Control)ChipType).Text.Contains("WM"))
		{
			if (Settings.Default.UserCount != 0 || HexLoadFlag)
			{
				watch.Reset();
				watch.Start();
				LoadMegFile(LoadFilePath, FirstFlag: false);
				BurnFuBin();
			}
		}
		else if (((Control)ChipType).Text.Contains("BAT32G"))
		{
			if (Settings.Default.UserCount != 0 || HexLoadFlag)
			{
				watch.Reset();
				watch.Start();
				LoadMegFile(LoadFilePath, FirstFlag: false);
				BurnBAT32Out(((Control)ChipType).Text);
			}
		}
		else if (((Control)ChipType).Text.Contains("STM32"))
		{
			if (Stm32BurnIndex != 0)
			{
				if (Settings.Default.LanguageType == 0)
				{
					MessageBox.Show("请勿重复点击", "STM32正在烧录", (MessageBoxButtons)0, (MessageBoxIcon)16);
				}
				else
				{
					MessageBox.Show("Do not click repeatedly", "STM32 is burning", (MessageBoxButtons)0, (MessageBoxIcon)16);
				}
			}
			else if (Settings.Default.UserCount != 0 || HexLoadFlag)
			{
				LoadMegFile(LoadFilePath, FirstFlag: false);
				BurnSTM32Hex();
			}
		}
		else if (((Control)ChipType).Text.Contains("TMS"))
		{
			if (DspBurnIndex != 0)
			{
				if (Settings.Default.LanguageType == 0)
				{
					MessageBox.Show("请勿重复点击", "DSP正在烧录", (MessageBoxButtons)0, (MessageBoxIcon)16);
				}
				else
				{
					MessageBox.Show("Do not click repeatedly", "DSP is burning", (MessageBoxButtons)0, (MessageBoxIcon)16);
				}
			}
			else if (Settings.Default.UserCount != 0 || HexLoadFlag)
			{
				LoadMegFile(LoadFilePath, FirstFlag: false);
				BurnDspHex();
				if (Settings.Default.LanguageType == 0)
				{
					((TextBoxBase)textBox1).AppendText("正在准备烧录，请耐心等待\r\n");
					((TextBoxBase)textBox1).AppendText("烧录过程中，请勿动烧录线或断电\r\n");
				}
				else
				{
					((TextBoxBase)textBox1).AppendText("Preparing to burn. Please be patient\r\n");
					((TextBoxBase)textBox1).AppendText("Do not move the burn wire or power off during burning process\r\n");
				}
				progressBar1.Value = 15;
			}
			else
			{
				MessageBox.Show(BurnCountText, BurnFailText, (MessageBoxButtons)0, (MessageBoxIcon)16);
			}
		}
		else
		{
			if (PopupBoxFlag)
			{
				return;
			}
			PopupBoxFlag = true;
			int num = -1;
			stlink.GetIdFunc("OPTION BYTE");
			progressBar1.Value = 10;
			if (stlink.LoadFileFunc(FilePath + "\\ProteOption.bin") != 1 || stlink.ProgAllFunc() == 1)
			{
			}
			if (stlink.LoadFileFunc(FilePath + "\\CleanOption.bin") == 1)
			{
				progressBar1.Value = 25;
				if (stlink.ProgAllFunc() != 1)
				{
					MessageBox.Show(CheckLineText, McuDecryptionFailText, (MessageBoxButtons)0, (MessageBoxIcon)16);
				}
			}
			stlink.GetIdFunc("PROGRAM MEMORY");
			stlink.CloseComFunc();
			Task task = new Task(() =>
			{
				Thread.Sleep(500);
			});
			task.Start();
			task.Wait();
			stlink.ReadAllFunc();
			stlink.CloseComFunc();
			stlink.GetIdFunc("OPTION BYTE");
			if (stlink.ReadAllFunc() != 1)
			{
				stlink.CloseComFunc();
				((TextBoxBase)textBox1).AppendText("OPTION BYTE Unprotection failed");
				((TextBoxBase)textBox1).ScrollToCaret();
				MessageBox.Show("OPTION BYTE Unprotection failed", "OPTION BYTE Unprotection failed", (MessageBoxButtons)0, (MessageBoxIcon)16);
				progressBar1.Value = 0;
				PopupBoxFlag = false;
				return;
			}
			FileSum = 0;
			this.MemSum = -1;
			if (stlink.CheckSumFunc(ref FileSum, ref this.MemSum) != 1)
			{
				stlink.CloseComFunc();
				((TextBoxBase)textBox1).AppendText("Unprotection cksum failed>> :" + this.MemSum);
				((TextBoxBase)textBox1).ScrollToCaret();
				MessageBox.Show(McuNotBlankText, "OPTION BYTE Unprotection cksum failed >>" + McuNotBlankText, (MessageBoxButtons)0, (MessageBoxIcon)16);
				progressBar1.Value = 0;
				PopupBoxFlag = false;
				return;
			}
			if (this.MemSum != 0)
			{
				stlink.CloseComFunc();
				((TextBoxBase)textBox1).AppendText("OPTION BYTE Chip data isn't zero>> :" + this.MemSum);
				((TextBoxBase)textBox1).AppendText(McuNotBlankText + "\r\n");
				((TextBoxBase)textBox1).ScrollToCaret();
				MessageBox.Show(McuNotBlankText, "OPTION BYTE Chip data isn't zero >> :" + this.MemSum, (MessageBoxButtons)0, (MessageBoxIcon)16);
				progressBar1.Value = 0;
				PopupBoxFlag = false;
				return;
			}
			stlink.GetIdFunc("PROGRAM MEMORY");
			if (stlink.ReadAllFunc() != 1)
			{
				stlink.CloseComFunc();
				((TextBoxBase)textBox1).AppendText("PROGRAM MEMORY Unprotection failed>> :" + this.MemSum);
				((TextBoxBase)textBox1).AppendText(McuNotBlankText + "\r\n");
				((TextBoxBase)textBox1).ScrollToCaret();
				MessageBox.Show(McuNotBlankText, "PROGRAM MEMORY Unprotection failed >>" + McuNotBlankText, (MessageBoxButtons)0, (MessageBoxIcon)16);
				progressBar1.Value = 0;
				PopupBoxFlag = false;
				return;
			}
			FileSum = 0;
			this.MemSum = -1;
			if (stlink.CheckSumFunc(ref FileSum, ref this.MemSum) != 1)
			{
				stlink.CloseComFunc();
				((TextBoxBase)textBox1).AppendText("PROGRAM MEMORY Unprotection cksum failed>> :" + this.MemSum);
				((TextBoxBase)textBox1).AppendText(McuNotBlankText + "\r\n");
				((TextBoxBase)textBox1).ScrollToCaret();
				MessageBox.Show(McuNotBlankText, "PROGRAM MEMORY Unprotection cksum failed >>" + McuNotBlankText, (MessageBoxButtons)0, (MessageBoxIcon)16);
				progressBar1.Value = 0;
				PopupBoxFlag = false;
				return;
			}
			if (this.MemSum != 0)
			{
				stlink.CloseComFunc();
				((TextBoxBase)textBox1).AppendText("PROGRAM MEMORY Chip data isn't zero >> :" + this.MemSum);
				((TextBoxBase)textBox1).AppendText(McuNotBlankText + "\r\n");
				((TextBoxBase)textBox1).ScrollToCaret();
				MessageBox.Show(McuNotBlankText, "PROGRAM MEMORY data isn't zero >> :" + this.MemSum, (MessageBoxButtons)0, (MessageBoxIcon)16);
				progressBar1.Value = 0;
				PopupBoxFlag = false;
				return;
			}
			stlink.GetIdFunc("DATA MEMORY");
			if (stlink.ReadAllFunc() != 1)
			{
				stlink.CloseComFunc();
				((TextBoxBase)textBox1).AppendText("DATA MEMORY Unprotection failed>> :" + this.MemSum);
				((TextBoxBase)textBox1).AppendText(McuNotBlankText + "\r\n");
				((TextBoxBase)textBox1).ScrollToCaret();
				MessageBox.Show(McuNotBlankText, "DATA MEMORY Unprotection failed >>" + McuNotBlankText, (MessageBoxButtons)0, (MessageBoxIcon)16);
				progressBar1.Value = 0;
				PopupBoxFlag = false;
				return;
			}
			FileSum = 0;
			this.MemSum = -1;
			if (stlink.CheckSumFunc(ref FileSum, ref this.MemSum) != 1)
			{
				stlink.CloseComFunc();
				((TextBoxBase)textBox1).AppendText("DATA MEMORY Unprotection cksum failed>> :" + this.MemSum);
				((TextBoxBase)textBox1).AppendText(McuNotBlankText + "\r\n");
				((TextBoxBase)textBox1).ScrollToCaret();
				MessageBox.Show(McuNotBlankText, "DATA MEMORY Unprotection cksum failed >>" + McuNotBlankText, (MessageBoxButtons)0, (MessageBoxIcon)16);
				progressBar1.Value = 0;
				PopupBoxFlag = false;
				return;
			}
			if (this.MemSum != 0)
			{
				stlink.CloseComFunc();
				((TextBoxBase)textBox1).AppendText("DATA MEMORY Chip data isn't zero >> :" + this.MemSum);
				((TextBoxBase)textBox1).AppendText(McuNotBlankText + "\r\n");
				((TextBoxBase)textBox1).ScrollToCaret();
				MessageBox.Show(McuNotBlankText, "DATA MEMORY Chip data isn't zero >> :" + this.MemSum, (MessageBoxButtons)0, (MessageBoxIcon)16);
				progressBar1.Value = 0;
				PopupBoxFlag = false;
				return;
			}
			progressBar1.Value = 40;
			LoadMegFile(LoadFilePath, FirstFlag: false);
			progressBar1.Value = 60;
			if (Settings.Default.UserCount != 0 || HexLoadFlag)
			{
				HexLoadFlag = false;
				num = -1;
				int mem_sum = 0;
				int num2 = 0;
				if (!stm8_burn("PROGRAM MEMORY", "c:\\Ccs_base_test\\test.hex", ref num))
				{
					this.MemSum = -1;
					progressBar1.Value = 0;
					PopupBoxFlag = false;
					stlink.CloseComFunc();
					return;
				}
				this.MemSum = num;
				if (STM8_EE_FLAG)
				{
					if (!stm8_burn("DATA MEMORY", FilePath + "\\test_ee.hex", ref mem_sum))
					{
						progressBar1.Value = 0;
						PopupBoxFlag = false;
						stlink.CloseComFunc();
						return;
					}
					num2 = mem_sum;
					if (mem_sum == 0)
					{
						((TextBoxBase)textBox1).AppendText("Inee burn Fail >>Inee data is empty!!!\r\n");
						((TextBoxBase)textBox1).ScrollToCaret();
						MessageBox.Show("Inee burn Fail", "Inee burn Fail >>Inee data is empty!!!", (MessageBoxButtons)0, (MessageBoxIcon)16);
						progressBar1.Value = 0;
						PopupBoxFlag = false;
						stlink.CloseComFunc();
						return;
					}
				}
				stlink.GetIdFunc("OPTION BYTE");
				if (stlink.ReadAllFunc() != 1)
				{
					stlink.CloseComFunc();
					((TextBoxBase)textBox1).AppendText("OPTION BYTE  failed");
					((TextBoxBase)textBox1).ScrollToCaret();
					MessageBox.Show("OPTION BYTE Unprotection failed", "OPTION BYTE  failed", (MessageBoxButtons)0, (MessageBoxIcon)16);
					progressBar1.Value = 0;
					PopupBoxFlag = false;
					return;
				}
				FileSum = 0;
				int MemSum = -1;
				if (stlink.CheckSumFunc(ref FileSum, ref MemSum) != 1)
				{
					stlink.CloseComFunc();
					((TextBoxBase)textBox1).AppendText("OPTION BYTE cksum failed>> :" + MemSum);
					((TextBoxBase)textBox1).ScrollToCaret();
					MessageBox.Show(McuNotBlankText, "OPTION BYTE  cksum failed >>" + McuNotBlankText, (MessageBoxButtons)0, (MessageBoxIcon)16);
					progressBar1.Value = 0;
					PopupBoxFlag = false;
					return;
				}
				if (MemSum != 0)
				{
					stlink.CloseComFunc();
					((TextBoxBase)textBox1).AppendText("OPTION BYTE Chip data isn't zero>> :" + MemSum);
					((TextBoxBase)textBox1).AppendText(McuNotBlankText + "\r\n");
					((TextBoxBase)textBox1).ScrollToCaret();
					MessageBox.Show(McuNotBlankText, "OPTION BYTE Chip data isn't zero >> :" + MemSum, (MessageBoxButtons)0, (MessageBoxIcon)16);
					progressBar1.Value = 0;
					PopupBoxFlag = false;
					return;
				}
				BurnOkFlag = true;
				stlink.GetIdFunc("PROGRAM MEMORY");
				stlink.CloseComFunc();
				task = new Task(() =>
				{
					Thread.Sleep(1000);
				});
				task.Start();
				task.Wait();
				progressBar1.Value = 0;
				if (STM8_EE_FLAG)
				{
					((TextBoxBase)textBox1).AppendText(BurnSuccessText + " " + CheckSumText + "ST:0x" + this.MemSum.ToString("X") + " EE:0x" + num2.ToString("X") + "\r\n");
				}
				else
				{
					((TextBoxBase)textBox1).AppendText(BurnSuccessText + " " + CheckSumText + ":0x" + this.MemSum.ToString("X") + "\r\n");
				}
				for (int num3 = 0; num3 < 60; num3++)
				{
					((TextBoxBase)textBox1).AppendText("-");
				}
				((TextBoxBase)textBox1).AppendText("\r\n");
				((TextBoxBase)textBox1).ScrollToCaret();
				progressBar1.Value = 100;
				if (STM8_EE_FLAG)
				{
					MessageBox.Show(CheckSumText + "ST:0x" + this.MemSum.ToString("X") + " EE:0x" + num2.ToString("X"), BurnSuccessText, (MessageBoxButtons)0, (MessageBoxIcon)64);
				}
				else
				{
					MessageBox.Show(CheckSumText + ":0x" + this.MemSum.ToString("X"), BurnSuccessText, (MessageBoxButtons)0, (MessageBoxIcon)64);
				}
			}
			else
			{
				MessageBox.Show(BurnCountText, BurnFailText, (MessageBoxButtons)0, (MessageBoxIcon)16);
			}
			PopupBoxFlag = false;
			progressBar1.Value = 0;
			BurnRunFlag = false;
		}
	}

	private void CleanChip_Click(object sender, EventArgs e)
	{
	}

	private void Remote_Protec_Click(object sender, EventArgs e)
	{
		//IL_0062: Unknown result type (might be due to invalid IL or missing references)
		//IL_004b: Unknown result type (might be due to invalid IL or missing references)
		//IL_042c: Unknown result type (might be due to invalid IL or missing references)
		//IL_0413: Unknown result type (might be due to invalid IL or missing references)
		//IL_02c8: Unknown result type (might be due to invalid IL or missing references)
		//IL_02ab: Unknown result type (might be due to invalid IL or missing references)
		if (((Control)ChipType).Text.Contains("TMS"))
		{
			if (DspBurnIndex != 0)
			{
				if (Settings.Default.LanguageType == 0)
				{
					MessageBox.Show("请勿重复点击", "DSP正在擦除", (MessageBoxButtons)0, (MessageBoxIcon)16);
				}
				else
				{
					MessageBox.Show("Do not click repeatedly", "DSP is eraseing", (MessageBoxButtons)0, (MessageBoxIcon)16);
				}
				return;
			}
			key7 = "AB38";
			key6 = "E9D3";
			key5 = "D8FF";
			key4 = "EBEE";
			string startFileName = "c:\\Ccs_base_test\\DebugServer\\bin\\DSLite.exe";
			string text = "C:\\Ccs_base_test\\" + ((Control)ChipType).Text + ".ccxml";
			string text2 = "c:\\Ccs_base_test\\generate.bin";
			string text3 = "";
			StreamWriter streamWriter = new StreamWriter(text2);
			text3 = ((!((Control)ChipType).Text.Contains("TMS320F280025") && !((Control)ChipType).Text.Contains("TMS320F2800135") && !((Control)ChipType).Text.Contains("TMS320F2800137")) ? ("{\"Texas Instruments XDS100v2 USB Debug Probe/C28xx\":{\"FlashKey7\":\"" + key7 + "\",\"FlashKey6\":\"" + key6 + "\",\"FlashKey5\":\"" + key5 + "\",\"FlashKey4\":\"" + key4 + "\"}}") : "{\"Texas Instruments XDS100v2 USB Debug Probe/C28xx_CPU1\":{}}");
			streamWriter.WriteLine(text3);
			streamWriter.Close();
			watch.Reset();
			watch.Start();
			if (WindowsIs64BitFlag)
			{
				RealAction(startFileName, "flash -c " + text + " -l " + text2 + " -e -v -f -u -a CalculateChecksum");
			}
			else
			{
				if (!Directory.Exists("C:\\ti\\uniflash_3.4\\Ccs_base_test\\scripting\\examples\\uniflash\\cmdLine"))
				{
					if (Settings.Default.LanguageType == 0)
					{
						MessageBox.Show("CCS UniFlash_V3.4  C盘默认路径不存在，请重新安装", "默认路径错误", (MessageBoxButtons)0, (MessageBoxIcon)16, (MessageBoxDefaultButton)0, (MessageBoxOptions)2097152);
					}
					else
					{
						MessageBox.Show("CCS UNIFLASH_V3.4 default path does not exist c disk, please reinstall", "Error in default path", (MessageBoxButtons)0, (MessageBoxIcon)16, (MessageBoxDefaultButton)0, (MessageBoxOptions)2097152);
					}
					return;
				}
				startFileName = "C:\\ti\\uniflash_3.4\\Ccs_base_test\\scripting\\examples\\uniflash\\cmdLine\\uniflash.bat";
				RealAction(startFileName, "-ccxml " + text + " -setOptions FlashKey7=" + key7 + " FlashKey6=" + key6 + " FlashKey5=" + key5 + " FlashKey4=" + key4 + " -operation \"CalculateChecksum\"");
			}
			if (Settings.Default.LanguageType == 0)
			{
				((TextBoxBase)textBox1).AppendText("正在准备烧录，请耐心等待\r\n");
				((TextBoxBase)textBox1).AppendText("烧录过程中，请勿动烧录线或断电\r\n");
			}
			else
			{
				((TextBoxBase)textBox1).AppendText("Preparing to burn. Please be patient\r\n");
				((TextBoxBase)textBox1).AppendText("Do not move the burn wire or power off during burning process\r\n");
			}
			progressBar1.Value = 15;
		}
		else
		{
			if (PopupBoxFlag)
			{
				return;
			}
			PopupBoxFlag = true;
			stlink.GetIdFunc("OPTION BYTE");
			progressBar1.Value = 50;
			if (stlink.LoadFileFunc(FilePath + "\\ProteOption.bin") != 1 || stlink.ProgAllFunc() == 1)
			{
			}
			if (stlink.LoadFileFunc(FilePath + "\\CleanOption.bin") == 1)
			{
				progressBar1.Value = 70;
				if (stlink.ProgAllFunc() == 1)
				{
					MessageBox.Show(McuBlank, McuDecryptionSuccessText, (MessageBoxButtons)0, (MessageBoxIcon)64);
				}
				else
				{
					MessageBox.Show(CheckLineText, McuDecryptionFailText, (MessageBoxButtons)0, (MessageBoxIcon)16);
				}
			}
			stlink.GetIdFunc("PROGRAM MEMORY");
			stlink.CloseComFunc();
			PopupBoxFlag = false;
			progressBar1.Value = 0;
		}
	}

	public uint RFP_InformationProc(IntPtr fash, uint type, uint pid, uint param1, IntPtr param2)
	{
		string text = null;
		if (type == 2)
		{
			if (param1 < ProgressNum)
			{
				ProgressNum = 0u;
			}
			else if (param1 >= ProgressNum + 10)
			{
				ProgressFlag = true;
				ProgressNum += 10u;
				progressBar1.Value = (int)ProgressNum;
				if (ProgressNum >= 100)
				{
					ProgressNum = 0u;
				}
				Console.WriteLine("完成进度:" + ProgressNum);
			}
		}
		switch (pid)
		{
		case 2u:
			switch (type)
			{
			case 0u:
				text = ((Settings.Default.LanguageType != 0) ? "Connecting to EZCUBE2 programmer...\r\n" : "正在连接EZCUBE2烧录器...\r\n");
				watch.Reset();
				watch.Start();
				break;
			case 1u:
				text = ((Settings.Default.LanguageType != 0) ? "EZCUBE2 writer successfully connected\r\n" : "EZCUBE2烧录器连接成功\r\n");
				break;
			}
			break;
		case 5u:
			if (type == 0)
			{
				text = ((Settings.Default.LanguageType != 0) ? "Prepare to erase the chip...\r\n" : "准备擦除芯片...\r\n");
			}
			else if (type == 3 && param1 == 16)
			{
				text = ((Settings.Default.LanguageType != 0) ? "The chip is ready to be erased\r\n" : "擦除芯片已准备妥当\r\n");
			}
			else if (type == 2 && ProgressFlag)
			{
				ProgressFlag = false;
				text = ((Settings.Default.LanguageType != 0) ? ("Erasing the chip... " + ProgressNum + "%\r\n") : ("正在擦除芯片中... " + ProgressNum + "%\r\n"));
			}
			else if (type == 1)
			{
				text = ((Settings.Default.LanguageType != 0) ? "Erasing the chip is complete\r\n" : "擦除芯片已完成\r\n");
			}
			break;
		case 6u:
			if (type == 0)
			{
				text = ((Settings.Default.LanguageType != 0) ? "Ready to burn the chip...\r\n" : "准备烧录芯片...\r\n");
			}
			else if (type == 3 && param1 == 16)
			{
				text = ((Settings.Default.LanguageType != 0) ? "The programming chip is ready\r\n" : "烧录芯片已准备妥当\r\n");
			}
			else if (type == 2 && ProgressFlag)
			{
				ProgressFlag = false;
				text = ((Settings.Default.LanguageType != 0) ? ("Burning the chip... " + ProgressNum + "%\r\n") : ("正在烧录芯片中... " + ProgressNum + "%\r\n"));
			}
			else if (type == 1)
			{
				text = ((Settings.Default.LanguageType != 0) ? "The chip has been burned\r\n" : "烧录芯片已完成\r\n");
			}
			break;
		case 10u:
			if (type == 0)
			{
				text = ((Settings.Default.LanguageType != 0) ? "Ready to program the verification chip...\r\n" : "准备编程校验芯片...\r\n");
			}
			else if (type == 3 && param1 == 16)
			{
				text = ((Settings.Default.LanguageType != 0) ? "The programming verification chip is ready\r\n" : "编程校验芯片已准备妥当\r\n");
			}
			else if (type == 2 && ProgressFlag)
			{
				ProgressFlag = false;
				text = ((Settings.Default.LanguageType != 0) ? ("Programming the verification chip... " + ProgressNum + "%\r\n") : ("正在编程校验芯片中... " + ProgressNum + "%\r\n"));
			}
			else
			{
				if (type != 1)
				{
					break;
				}
				text = ((Settings.Default.LanguageType != 0) ? "Programming the verification chip has been completed\r\n" : "编程校验芯片已完成\r\n");
				if (((Control)ChipType).Text.Contains("R7FA2L"))
				{
					if (Settings.Default.LanguageType == 0)
					{
						String_RFP_checksum = "校验码读取成功 \r\nCodeFlash cksum: 0x" + (EZCUBE2.Instance.filecksum[0] & 0xFFFF).ToString("X4") + "\r\nDataFlash cksum: 0x" + (EZCUBE2.Instance.filecksum[1] & 0xFFFF).ToString("X4") + "\r\n";
					}
					else
					{
						String_RFP_checksum = "Check code read successfully \r\nCodeFlash cksum: 0x" + (EZCUBE2.Instance.filecksum[0] & 0xFFFF).ToString("X4") + "\r\nDataFlash cksum: 0x" + (EZCUBE2.Instance.filecksum[1] & 0xFFFF).ToString("X4") + "\r\n";
					}
				}
			}
			break;
		case 9u:
			if (type == 3 && param1 == 1)
			{
				text = ((Settings.Default.LanguageType != 0) ? "Read the check code from the chip...\r\n" : "从芯片中读取校验码...\r\n");
			}
			break;
		case 20u:
			if (type == 0)
			{
				if (((Control)ChipType).Text.Contains("Rx24T"))
				{
					if (EZCUBE2.Instance.checksum[0] == 0 && EZCUBE2.Instance.checksum[1] == 0)
					{
						text = ((Settings.Default.LanguageType != 0) ? (String_RFP_checksum = "Failed to read check code \r\n") : (String_RFP_checksum = "校验码读取失败 \r\n"));
					}
					else
					{
						text = ((Settings.Default.LanguageType != 0) ? (String_RFP_checksum = "Check code read successfully \r\nCodeFlash cksum: 0x" + EZCUBE2.Instance.checksum[0].ToString("X4") + "\r\nDataFlash cksum: 0x" + EZCUBE2.Instance.checksum[1].ToString("X4") + "\r\n") : (String_RFP_checksum = "校验码读取成功 \r\nCodeFlash cksum: 0x" + EZCUBE2.Instance.checksum[0].ToString("X4") + "\r\nDataFlash cksum: 0x" + EZCUBE2.Instance.checksum[1].ToString("X4") + "\r\n"));
					}
				}
				else if (((Control)ChipType).Text.Contains("Rx23T5") || ((Control)ChipType).Text.Contains("Rx26T"))
				{
					if (EZCUBE2.Instance.checksum[0] == 0 && EZCUBE2.Instance.checksum[1] == 0)
					{
						text = ((Settings.Default.LanguageType != 0) ? (String_RFP_checksum = "Failed to read check code \r\n") : (String_RFP_checksum = "校验码读取失败 \r\n"));
					}
					else
					{
						text = ((Settings.Default.LanguageType != 0) ? (String_RFP_checksum = "Check code read successfully \r\nCodeFlash cksum: 0x" + EZCUBE2.Instance.checksum[0].ToString("X8") + "\r\nDataFlash cksum: 0x" + EZCUBE2.Instance.checksum[1].ToString("X8") + "\r\nDevice Checksum: 0x" + (EZCUBE2.Instance.checksum[0] + EZCUBE2.Instance.checksum[1]).ToString("X8") + "\r\n") : (String_RFP_checksum = "校验码读取成功 \r\nCodeFlash cksum: 0x" + EZCUBE2.Instance.checksum[0].ToString("X8") + "\r\nDataFlash cksum: 0x" + EZCUBE2.Instance.checksum[1].ToString("X8") + "\r\nDevice Checksum: 0x" + (EZCUBE2.Instance.checksum[0] + EZCUBE2.Instance.checksum[1]).ToString("X8") + "\r\n"));
					}
				}
				else if (((Control)ChipType).Text.Contains("R5F100FL"))
				{
					text = ((Settings.Default.LanguageType != 0) ? (String_RFP_checksum = "Check code read successfully \r\nCodeFlash cksum: 0x" + EZCUBE2.Instance.checksum[0].ToString("X4") + "\r\nDataFlash cksum: 0x" + EZCUBE2.Instance.checksum[1].ToString("X4") + "\r\n") : (String_RFP_checksum = "校验码读取成功 \r\nCodeFlash cksum: 0x" + EZCUBE2.Instance.checksum[0].ToString("X4") + "\r\nDataFlash cksum: 0x" + EZCUBE2.Instance.checksum[1].ToString("X4") + "\r\n"));
				}
				else
				{
					if (!((Control)ChipType).Text.Contains("R7FA2L"))
					{
						break;
					}
					if (String_RFP_checksum != null)
					{
						if (!String_RFP_checksum.Contains("校验码读取成功") && !String_RFP_checksum.Contains("Check code read successfully"))
						{
							text = ((Settings.Default.LanguageType != 0) ? (String_RFP_checksum = "Check code read successfully \r\nCodeFlash cksum: 0x" + EZCUBE2.Instance.checksum[0].ToString("X4") + "\r\nDataFlash cksum: 0x" + EZCUBE2.Instance.checksum[1].ToString("X4") + "\r\n") : (String_RFP_checksum = "校验码读取成功 \r\nCodeFlash cksum: 0x" + EZCUBE2.Instance.checksum[0].ToString("X4") + "\r\nDataFlash cksum: 0x" + EZCUBE2.Instance.checksum[1].ToString("X4") + "\r\n"));
						}
					}
					else
					{
						text = ((Settings.Default.LanguageType != 0) ? (String_RFP_checksum = "CodeFlash cksum: 0x" + EZCUBE2.Instance.checksum[0].ToString("X4") + "\r\nDataFlash cksum: 0x" + EZCUBE2.Instance.checksum[1].ToString("X4") + "\r\n") : (String_RFP_checksum = "CodeFlash cksum: 0x" + EZCUBE2.Instance.checksum[0].ToString("X4") + "\r\nDataFlash cksum: 0x" + EZCUBE2.Instance.checksum[1].ToString("X4") + "\r\n"));
					}
				}
			}
			else
			{
				if (!((Control)ChipType).Text.Contains("R7FA2L") && !((Control)ChipType).Text.Contains("R5F100FL"))
				{
					text = ((Settings.Default.LanguageType == 0) ? (String_RFP_checksum = "校验码读取成功 \r\nCodeFlash cksum: 0x" + EZCUBE2.Instance.checksum[0].ToString("X4") + "\r\nDataFlash cksum: 0x" + EZCUBE2.Instance.checksum[1].ToString("X4") + "\r\n") : (String_RFP_checksum = "Check code read successfully \r\nCodeFlash cksum: 0x" + EZCUBE2.Instance.checksum[0].ToString("X4") + "\r\nDataFlash cksum: 0x" + EZCUBE2.Instance.checksum[1].ToString("X4") + "\r\n"));
				}
				progressBar1.Value = 100;
			}
			break;
		}
		Console.WriteLine(">>> pid:{0} type:{1} paraml:{2}", pid, type, param1);
		if (text != null)
		{
			((TextBoxBase)textBox1).AppendText(text);
			Console.WriteLine(">>> {0}", text);
		}
		if (ProgressNum >= 100)
		{
			ProgressNum = 0u;
		}
		if (pid == 20 && type == 1)
		{
			BurnOkFlag = true;
			watch.Stop();
			if (Settings.Default.LanguageType == 0)
			{
				Console.WriteLine("RL78代码结束时间：{0}(毫秒)", watch.ElapsedMilliseconds);
				((TextBoxBase)textBox1).AppendText("-->操作已完成,操作耗时：" + (double)watch.ElapsedMilliseconds / 1000.0 + "(秒)\r\n");
			}
			else
			{
				Console.WriteLine("RL78代码结束时间：{0}(毫秒)", watch.ElapsedMilliseconds);
				((TextBoxBase)textBox1).AppendText("-->The operation has been completed and the operation takes time：" + (double)watch.ElapsedMilliseconds / 1000.0 + "(s)\r\n");
			}
			for (int i = 0; i < 30; i++)
			{
				((TextBoxBase)textBox1).AppendText("-.");
			}
			((TextBoxBase)textBox1).AppendText("\r\n");
			RfpResultPending = true;
			progressBar1.Value = 0;
		}
		return 0u;
	}

	private void ShowRfpChecksumResult(bool opFailed)
	{
		//IL_00b9: Unknown result type (might be due to invalid IL or missing references)
		//IL_008c: Unknown result type (might be due to invalid IL or missing references)
		if (!RfpResultPending)
		{
			return;
		}
		RfpResultPending = false;
		if (opFailed || String_RFP_checksum == null)
		{
			String_RFP_checksum = "";
			return;
		}
		if (String_RFP_checksum.Contains("Failed") || String_RFP_checksum.Contains("失败"))
		{
			MessageBox.Show(((Control)ChipType).Text + "\r\n" + String_RFP_checksum, "Fail", (MessageBoxButtons)0, (MessageBoxIcon)16);
		}
		else
		{
			MessageBox.Show(((Control)ChipType).Text + "\r\n" + String_RFP_checksum, "Success", (MessageBoxButtons)0, (MessageBoxIcon)64);
		}
		String_RFP_checksum = "";
	}

	private bool stm8_burn(string mcu_area, string filepath, ref int mem_sum)
	{
		//IL_006f: Unknown result type (might be due to invalid IL or missing references)
		//IL_00ed: Unknown result type (might be due to invalid IL or missing references)
		//IL_0102: Unknown result type (might be due to invalid IL or missing references)
		//IL_01bf: Unknown result type (might be due to invalid IL or missing references)
		//IL_0247: Unknown result type (might be due to invalid IL or missing references)
		//IL_02c1: Unknown result type (might be due to invalid IL or missing references)
		uint num = 0u;
		stlink.GetIdFunc(mcu_area);
		if (stlink.LoadFileFunc(filepath) != 1)
		{
			((TextBoxBase)textBox1).AppendText(McuNotBlankText + "LoadFail " + mcu_area + "\r\n");
			((TextBoxBase)textBox1).ScrollToCaret();
			MessageBox.Show(McuNotBlankText, McuNotBlankText + "LoadFail " + mcu_area, (MessageBoxButtons)0, (MessageBoxIcon)16);
			progressBar1.Value = 0;
			PopupBoxFlag = false;
			return false;
		}
		switch (stlink.ProgAllFunc())
		{
		case 2u:
			((TextBoxBase)textBox1).AppendText(McuNotBlankText + "VerifyFail " + mcu_area + "\r\n");
			((TextBoxBase)textBox1).ScrollToCaret();
			MessageBox.Show(McuNotBlankText, McuNotBlankText + "VerifyFail " + mcu_area, (MessageBoxButtons)0, (MessageBoxIcon)16);
			MessageBox.Show(McuNotBlankText, CheckSumFailText, (MessageBoxButtons)0, (MessageBoxIcon)16);
			progressBar1.Value = 0;
			PopupBoxFlag = false;
			return false;
		default:
			((TextBoxBase)textBox1).AppendText(SolutionText + "ProgAllFail " + mcu_area + "\r\n");
			((TextBoxBase)textBox1).ScrollToCaret();
			MessageBox.Show(SolutionText + "ProgAllFail " + mcu_area + ":\n1." + CheckMcuText + "\n2." + CheckLineText + "\n3." + CheckStlinkText, BurnFailText, (MessageBoxButtons)0, (MessageBoxIcon)16);
			progressBar1.Value = 0;
			PopupBoxFlag = false;
			return false;
		case 1u:
			if (stlink.CheckSumFunc(ref FileSum, ref mem_sum) != 1)
			{
				((TextBoxBase)textBox1).AppendText(McuNotBlankText + "CksumFail " + mcu_area + "\r\n");
				((TextBoxBase)textBox1).ScrollToCaret();
				MessageBox.Show(McuNotBlankText, McuNotBlankText + "CksumFail " + mcu_area, (MessageBoxButtons)0, (MessageBoxIcon)16);
				progressBar1.Value = 0;
				PopupBoxFlag = false;
				return false;
			}
			if (FileSum != mem_sum)
			{
				((TextBoxBase)textBox1).AppendText(McuNotBlankText + "File_Mem_CksumFail " + mcu_area + "\r\n");
				((TextBoxBase)textBox1).ScrollToCaret();
				MessageBox.Show(McuNotBlankText, McuNotBlankText + "File_Mem_CksumFail " + mcu_area, (MessageBoxButtons)0, (MessageBoxIcon)16);
				progressBar1.Value = 0;
				PopupBoxFlag = false;
				return false;
			}
			return true;
		}
	}

	private void Burn_Jlink(string mcuname)
	{
		if (mcuname == "R5F523T5")
		{
			Rx23T5BurnFlag = 0;
			RealAction("C:\\Ccs_base_test\\jlinkburn\\JFlash.exe ", "C:\\Ccs_base_test\\jlinkburn\\R5F23T5_Cmd.bin");
		}
		else if (mcuname.Contains("LKS32MC07"))
		{
			lksIsReadAction = false;
			Connect_Error = false;
			DeleteLksReadbackFiles();
			RealAction("C:\\Ccs_base_test\\jlinkburn\\JFlash.exe ", PrepareLksBurnScript());
		}
		else if (mcuname.Contains("BAT32G135"))
		{
			RealAction("C:\\Ccs_base_test\\jlinkburn\\JFlash.exe", "-commanderscript \"C:\\Ccs_base_test\\jlinkburn\\BAT135_Cmd.bin\"");
		}
		if (mcuname == "BAT32G137GH32FP")
		{
			RealAction("C:\\Ccs_base_test\\jlinkburn\\JFlash.exe", "-commanderscript \"C:\\Ccs_base_test\\jlinkburn\\BAT32G137_Cmd.bin\"");
		}
		if (Settings.Default.LanguageType == 0)
		{
			((TextBoxBase)textBox1).AppendText("正在准备烧录，请耐心等待几秒\r\n");
			((TextBoxBase)textBox1).AppendText("烧录过程中，请勿动烧录线或断电\r\n");
		}
		else
		{
			((TextBoxBase)textBox1).AppendText("Preparing to burn. Please be patient\r\n");
			((TextBoxBase)textBox1).AppendText("Do not move the burn wire or power off during burning process\r\n");
		}
		progressBar1.Value = 30;
		ProgressValue = 30;
	}

	private string PrepareLksBurnScript()
	{
		string text = "C:\\Ccs_base_test\\jlinkburn\\LKS32MC07x.bin";
		string text2 = "C:\\Ccs_base_test\\jlinkburn\\LKS32MC07x_UnlockBurn.bin";
		try
		{
			List<string> list = new List<string>(File.ReadAllLines(text));
			int num = list.FindIndex((string x) => x.Trim().ToLower() == "connect");
			if (num < 0)
			{
				return text;
			}
			string[] collection = new string[18]
			{
				"sleep 100", "w4 0x40011700 0x00003C00", "w4 0x400000A8 0x00007A83", "w4 0x40000080 0x000011FF", "sleep 100", "mem32 0x400000A0 1", "w4 0x00020000 0x000000E0", "w4 0x400000D0 0x00008FCA", "w4 0x00020000 0x800080E0", "w4 0x00020010 0x7654DCBA",
				"sleep 300", "mem32 0x0002001C 1", "mem32 0x00020018 1", "mem32 0x00020014 1", "w4 0x00020000 0x00000060", "w4 0x400000D0 0x00000000", "r", "sleep 100"
			};
			list.InsertRange(num + 1, collection);
			File.WriteAllText(text2, string.Join("\r\n", list.ToArray()) + "\r\n");
			return text2;
		}
		catch
		{
			return text;
		}
	}

	private void Scburn(string mcutype)
	{
		//IL_0282: Unknown result type (might be due to invalid IL or missing references)
		//IL_0257: Unknown result type (might be due to invalid IL or missing references)
		string text = "";
		bool flag = false;
		if (!T.PluginInit(ScPath, ref text))
		{
			return;
		}
		SetpProgressBar(30);
		Console.WriteLine("\r\n" + DateTime.Now.ToString() + ":Flashing...\r\n");
		if (T.PluginFlash(SocProgrampath, ref text))
		{
			TextBox1AsynchronousAppend("\r\nFlash succ!");
			flag = true;
			Console.WriteLine("\r\nFlash succ!");
		}
		else
		{
			TextBox1AsynchronousAppend("\r\nFlash error:" + text);
			Console.WriteLine("\r\nFlash error:" + text);
		}
		SetpProgressBar(50);
		if (!mcutype.Contains("SC32") && !mcutype.Contains("SC92") && !mcutype.Contains("SC95F8671") && !mcutype.Contains("SC95F8615B"))
		{
			if (T.PluginReadCRC(ScChipType, ref text))
			{
				TextBox1AsynchronousAppend("\r\nReadCRC succ:" + text);
				Console.WriteLine("\r\nReadCRC succ:" + text);
			}
			else
			{
				TextBox1AsynchronousAppend("\r\nReadCRC error:" + text);
				Console.WriteLine("\r\nReadCRC error:" + text);
			}
		}
		SetpProgressBar(80);
		DelectDspFile();
		if (flag)
		{
			SetpProgressBar(100);
			if (!HexLoadFlag && Settings.Default.UserCount != 0)
			{
				Settings.Default.UserCount--;
				((SettingsBase)Settings.Default).Save();
				ModDataMdb(FilePath + "\\mbc.bin", Settings.Default.InternetTime.ToString(), Settings.Default.UserCount);
				TextBox1AsynchronousAppend("\r\n" + FileCountText + " " + Settings.Default.UserCount + "\r\n");
			}
			MessageBox.Show(ScChipType + "  Burn successful:\r\nROM CRC:" + text, "Success", (MessageBoxButtons)0, (MessageBoxIcon)64);
			SetpProgressBar(0);
		}
		else
		{
			MessageBox.Show(ScChipType + "  Burn failed.:\r\nROM CRC:" + text, "Success", (MessageBoxButtons)0, (MessageBoxIcon)64);
			SetpProgressBar(0);
		}
	}

	private void BurnBinLogic()
	{
		//IL_0126: Unknown result type (might be due to invalid IL or missing references)
		//IL_0117: Unknown result type (might be due to invalid IL or missing references)
		//IL_016a: Unknown result type (might be due to invalid IL or missing references)
		//IL_015b: Unknown result type (might be due to invalid IL or missing references)
		//IL_01d1: Unknown result type (might be due to invalid IL or missing references)
		//IL_01c2: Unknown result type (might be due to invalid IL or missing references)
		//IL_0459: Unknown result type (might be due to invalid IL or missing references)
		//IL_0436: Unknown result type (might be due to invalid IL or missing references)
		if (((Control)ChipType).Text.Contains("24C"))
		{
			if (((ListControl)ChipType).SelectedIndex == 4)
			{
				CurrentEEtype = EEPROM_TYPE.ID_24C16;
				AT24C10 = 1u;
			}
			else if (((ListControl)ChipType).SelectedIndex == 5)
			{
				CurrentEEtype = EEPROM_TYPE.ID_24C16;
			}
			else if (((ListControl)ChipType).SelectedIndex == 6)
			{
				CurrentEEtype = EEPROM_TYPE.ID_24C32;
			}
			else if (((ListControl)ChipType).SelectedIndex == 7)
			{
				CurrentEEtype = EEPROM_TYPE.ID_24C64;
			}
			else if (((ListControl)ChipType).SelectedIndex == 8)
			{
				CurrentEEtype = EEPROM_TYPE.ID_24C256;
			}
			else if (((ListControl)ChipType).SelectedIndex == 9)
			{
				CurrentEEtype = EEPROM_TYPE.ID_24C1024;
			}
			else
			{
				CurrentEEtype = (EEPROM_TYPE)((ListControl)ChipType).SelectedIndex;
			}
			if (Bytebuff == null)
			{
				if (Settings.Default.LanguageType == 0)
				{
					MessageBox.Show("未加载EE烧录文件");
				}
				else
				{
					MessageBox.Show("EE file not load");
				}
				return;
			}
			double num = Math.Pow(2.0, (double)CurrentEEtype);
			int num2 = (int)num * 1024 / 8;
			if (Bytebuff.Length > num2)
			{
				if (Settings.Default.LanguageType == 0)
				{
					MessageBox.Show("EE型号过小,请重新选择");
				}
				else
				{
					MessageBox.Show("EE type selection incorrect");
				}
				return;
			}
			byte[] array = new byte[num2];
			if (num > 0.0)
			{
				for (int i = 0; i < Bytebuff.Length; i++)
				{
					array[i] = Bytebuff[i];
				}
				for (int j = Bytebuff.Length; j < num2; j++)
				{
					array[j] = byte.MaxValue;
				}
				long num3 = CH341OpenDevice(0);
				GCHandle gCHandle = GCHandle.Alloc(array, GCHandleType.Pinned);
				IntPtr intPtr = gCHandle.AddrOfPinnedObject();
				bool flag = CH341WriteEEPROM(0, CurrentEEtype, 0, num2, intPtr);
				if (gCHandle.IsAllocated)
				{
					gCHandle.Free();
				}
				byte[] array2 = new byte[num2];
				bool flag2 = CH341ReadEEPROM(0, CurrentEEtype, 0, num2, ref array2[0]);
				CH341CloseDevice(0);
				long num4 = 0L;
				if (AT24C10 == 1)
				{
					AT24C10 = 0u;
					num2 = 1536;
				}
				for (int k = 0; k < Bytebuff.Length; k++)
				{
					num4 += array2[k];
				}
				BurnBinCheckSum = num4;
				((TextBoxBase)textBox1).AppendText(DateTime.Now.ToString() + "\r\n");
				if (Settings.Default.LanguageType == 0)
				{
					((TextBoxBase)textBox1).AppendText("EE烧录校验码:0x" + BurnBinCheckSum.ToString("X4") + "\r\n");
				}
				else
				{
					((TextBoxBase)textBox1).AppendText("Burn EESum:0x" + BurnBinCheckSum.ToString("X4") + "\r\n");
				}
				for (int l = 0; l < 60; l++)
				{
					((TextBoxBase)textBox1).AppendText("-");
				}
				((TextBoxBase)textBox1).AppendText("\r\n");
				((TextBoxBase)textBox1).ScrollToCaret();
				if (LoadBinCheckSum == BurnBinCheckSum && LoadBinCheckSum != 0)
				{
					MessageBox.Show("EE" + CheckSumText + ":0x" + BurnBinCheckSum.ToString("X"), BurnSuccessText, (MessageBoxButtons)0, (MessageBoxIcon)64);
				}
				else
				{
					MessageBox.Show("EE" + BurnFailText, BurnFailText, (MessageBoxButtons)0, (MessageBoxIcon)16);
				}
			}
		}
		else if (Settings.Default.LanguageType == 0)
		{
			MessageBox.Show("未选择EE型号");
		}
		else
		{
			MessageBox.Show("EE type not selected");
		}
	}

	private void BurnBin()
	{
		Task task = new Task(() =>
		{
			Console.WriteLine("Background task is running...");
			Thread.Sleep(4000);
			Console.WriteLine("Background task completed.");
		});
		task.Start();
		Console.WriteLine("Main thread continues to run...");
		if (Settings.Default.LanguageType == 0)
		{
			((TextBoxBase)textBox1).AppendText("正在烧录中，请稍等...\r\n");
		}
		else
		{
			((TextBoxBase)textBox1).AppendText("Burning in progress, please wait a moment...\r\n");
		}
		task.Wait();
		BurnBinLogic();
		Console.WriteLine("All tasks have been completed.");
	}

	private void CleanBin()
	{
		//IL_00fc: Unknown result type (might be due to invalid IL or missing references)
		//IL_00ed: Unknown result type (might be due to invalid IL or missing references)
		//IL_020f: Unknown result type (might be due to invalid IL or missing references)
		//IL_01f0: Unknown result type (might be due to invalid IL or missing references)
		if (((Control)ChipType).Text.Contains("24C"))
		{
			if (((ListControl)ChipType).SelectedIndex == 4)
			{
				CurrentEEtype = EEPROM_TYPE.ID_24C16;
			}
			else if (((ListControl)ChipType).SelectedIndex == 5)
			{
				CurrentEEtype = EEPROM_TYPE.ID_24C16;
			}
			else if (((ListControl)ChipType).SelectedIndex == 6)
			{
				CurrentEEtype = EEPROM_TYPE.ID_24C32;
			}
			else if (((ListControl)ChipType).SelectedIndex == 7)
			{
				CurrentEEtype = EEPROM_TYPE.ID_24C64;
			}
			else if (((ListControl)ChipType).SelectedIndex == 8)
			{
				CurrentEEtype = EEPROM_TYPE.ID_24C1024;
			}
			else
			{
				CurrentEEtype = (EEPROM_TYPE)((ListControl)ChipType).SelectedIndex;
			}
			double num = Math.Pow(2.0, (double)CurrentEEtype);
			int num2 = (int)num * 1024 / 8;
			byte[] array = new byte[num2];
			if (!(num > 0.0))
			{
				return;
			}
			for (int i = 0; i < num2; i++)
			{
				array[i] = byte.MaxValue;
			}
			long num3 = CH341OpenDevice(0);
			GCHandle gCHandle = GCHandle.Alloc(array, GCHandleType.Pinned);
			IntPtr intPtr = gCHandle.AddrOfPinnedObject();
			bool flag = CH341WriteEEPROM(0, CurrentEEtype, 0, num2, intPtr);
			if (gCHandle.IsAllocated)
			{
				gCHandle.Free();
			}
			byte[] array2 = new byte[num2];
			bool flag2 = CH341ReadEEPROM(0, CurrentEEtype, 0, num2, ref array2[0]);
			CH341CloseDevice(0);
			for (int j = 0; j < num2; j++)
			{
				if (array2[j] != byte.MaxValue)
				{
					MessageBox.Show("EE擦除失败,EE数据不为空");
					return;
				}
			}
			MessageBox.Show("EE擦除成功");
		}
		else if (Settings.Default.LanguageType == 0)
		{
			MessageBox.Show("未选择EE型号");
		}
		else
		{
			MessageBox.Show("EE type not selected");
		}
	}

	private void textBox1_DragEnter(object sender, DragEventArgs e)
	{
		if (e.Data.GetDataPresent(DataFormats.FileDrop))
		{
			e.Effect = (DragDropEffects)(-2147483645);
		}
	}

	private void textBox1_DragDrop(object sender, DragEventArgs e)
	{
		//IL_00a5: Unknown result type (might be due to invalid IL or missing references)
		try
		{
			DspBurnIndex = 0;
			Stm32BurnIndex = 0;
			progressBar1.Value = 0;
			STM8_EE_FLAG = false;
			if (File.Exists("c:\\Ccs_base_test\\test.hex"))
			{
				File.Delete("c:\\Ccs_base_test\\test.hex");
			}
			if (File.Exists(SocProgrampath))
			{
				File.Delete(SocProgrampath);
			}
			LoadFilePath = (string[])e.Data.GetData(DataFormats.FileDrop, false);
			LoadMegFile(LoadFilePath, FirstFlag: true);
		}
		catch (Exception ex)
		{
			if (debugFlag)
			{
				MessageBox.Show(ex.Message + "[7]");
			}
		}
	}

	private void label1_Click(object sender, EventArgs e)
	{
		ST_Setup();
		RL78_Setup();
		MesDown_Setup();
		Jlink_Setup();
	}

	private void label2_Click(object sender, EventArgs e)
	{
		DSP_Setup();
	}

	private void SkinRadioButton3_Click(object sender, EventArgs e)
	{
		CH341_Setup();
	}

	private void Jlink_Setup()
	{
		//IL_0060: Unknown result type (might be due to invalid IL or missing references)
		//IL_004e: Unknown result type (might be due to invalid IL or missing references)
		try
		{
			if (Directory.Exists("C:\\Ccs_base_test"))
			{
				if (Directory.Exists("C:\\Windows\\SysWOW64"))
				{
					Process.Start("C:\\Ccs_base_test\\drivers\\jlink_drivers\\dpinst_amd64.exe", "/sw /f");
				}
				else
				{
					Process.Start("C:\\Ccs_base_test\\drivers\\jlink_drivers\\dpinst_x86.exe", "/sw /f");
				}
			}
			else
			{
				MessageBox.Show("缺少ccs文件夹");
			}
		}
		catch (Exception ex)
		{
			MessageBox.Show(ex.ToString());
		}
	}

	private void MesDown_Setup()
	{
		//IL_0035: Unknown result type (might be due to invalid IL or missing references)
		try
		{
			Process process = Process.Start(AppDomain.CurrentDomain.BaseDirectory + "\\DriverInterface\\MesDown\\drive\\MesDown_drive\\config.bat");
			process.WaitForExit();
			process.Close();
		}
		catch (Exception ex)
		{
			MessageBox.Show(ex.ToString());
		}
	}

	private void RL78_Setup()
	{
		//IL_004b: Unknown result type (might be due to invalid IL or missing references)
		//IL_0039: Unknown result type (might be due to invalid IL or missing references)
		try
		{
			if (Directory.Exists("C:\\Windows\\SysWOW64"))
			{
				Process.Start(AppDomain.CurrentDomain.BaseDirectory + "\\DriverInterface\\EZCUBE2\\Driver\\x64\\DPInst.exe", "/sw /f");
			}
			else
			{
				MessageBox.Show("暂无32位系统驱动，请使用64位电脑");
			}
		}
		catch (Exception ex)
		{
			MessageBox.Show(ex.ToString());
		}
	}

	private void CH341_Setup()
	{
		//IL_0060: Unknown result type (might be due to invalid IL or missing references)
		//IL_004e: Unknown result type (might be due to invalid IL or missing references)
		try
		{
			if (Directory.Exists("C:\\Ccs_base_test"))
			{
				if (Directory.Exists("C:\\Windows\\SysWOW64"))
				{
					Process.Start("C:\\Ccs_base_test\\drivers\\CH341PAR\\dpinst_amd64.exe", "/sw /f");
				}
				else
				{
					Process.Start("C:\\Ccs_base_test\\drivers\\CH341PAR\\dpinst_x86.exe", "/sw /f");
				}
			}
			else
			{
				MessageBox.Show("缺少ccs文件夹");
			}
		}
		catch (Exception ex)
		{
			MessageBox.Show(ex.ToString());
		}
	}

	private void ST_Setup()
	{
		//IL_0060: Unknown result type (might be due to invalid IL or missing references)
		//IL_004e: Unknown result type (might be due to invalid IL or missing references)
		try
		{
			if (Directory.Exists("C:\\Ccs_base_test"))
			{
				if (Directory.Exists("C:\\Windows\\SysWOW64"))
				{
					Process.Start("C:\\Ccs_base_test\\drivers\\stlink\\win8\\dpinst_amd64.exe", "/sw /f");
				}
				else
				{
					Process.Start("C:\\Ccs_base_test\\drivers\\stlink\\win8\\dpinst_x86.exe", "/sw /f");
				}
			}
			else
			{
				MessageBox.Show("缺少ccs文件夹");
			}
		}
		catch (Exception ex)
		{
			MessageBox.Show(ex.ToString());
		}
	}

	private void DSP_Setup()
	{
		//IL_0060: Unknown result type (might be due to invalid IL or missing references)
		//IL_004e: Unknown result type (might be due to invalid IL or missing references)
		try
		{
			if (Directory.Exists("C:\\Ccs_base_test"))
			{
				if (Directory.Exists("C:\\Windows\\SysWOW64"))
				{
					Process.Start("C:\\Ccs_base_test\\drivers\\xds100_drivers\\ftdi\\dpinst_amd64.exe", "/sw /f");
				}
				else
				{
					Process.Start("C:\\Ccs_base_test\\drivers\\xds100_drivers\\ftdi\\dpinst_x86.exe", "/sw /f");
				}
			}
			else
			{
				MessageBox.Show("缺少ccs文件夹");
			}
		}
		catch (Exception ex)
		{
			MessageBox.Show(ex.ToString());
		}
	}

	private void DSPXDS110_Setup()
	{
		//IL_0060: Unknown result type (might be due to invalid IL or missing references)
		//IL_004e: Unknown result type (might be due to invalid IL or missing references)
		try
		{
			if (Directory.Exists("C:\\Ccs_base_test"))
			{
				if (Directory.Exists("C:\\Windows\\SysWOW64"))
				{
					Process.Start("C:\\Ccs_base_test\\drivers\\xds110_drivers\\dpinst_amd64.exe", "/sw /f");
				}
				else
				{
					Process.Start("C:\\Ccs_base_test\\drivers\\xds110_drivers\\dpinst_x86.exe", "/sw /f");
				}
			}
			else
			{
				MessageBox.Show("缺少ccs文件夹");
			}
		}
		catch (Exception ex)
		{
			MessageBox.Show(ex.ToString());
		}
	}

	private void Dfile_DeleteErrorEvent(object sender, EventArgs e)
	{
		//IL_001a: Unknown result type (might be due to invalid IL or missing references)
		if (!((Control)this).InvokeRequired)
		{
			MessageBox.Show((sender as AbsoluteFile).ErrorString);
			return;
		}
		((Control)this).BeginInvoke((Delegate)new DefaulEventDelegate(Dfile_DeleteErrorEvent), new object[2] { sender, e });
	}

	private void Dfile_FinishDeleteFileEvent(object sender, EventArgs e)
	{
		if (((Control)this).InvokeRequired)
		{
			((Control)this).BeginInvoke((Delegate)new DefaulEventDelegate(Dfile_FinishDeleteFileEvent), new object[2] { sender, e });
		}
	}

	private void Form1_Closed(object sender, EventArgs e)
	{
	}

	private bool Search_STM8(ArrayList MegFile)
	{
		int num = 0;
		for (num = ((!Ver2_2Flag) ? 8 : 3); num < MegFile.Count; num++)
		{
			string text = (string)MegFile[num];
			string text2 = text.Substring(0, 7);
			if (text2 == ":204000")
			{
				STM8_EE_FLAG = true;
				STM8_EE_CurrentIndex = num;
			}
			else if (text2 == ":108000")
			{
				STM8_CurrentIndex = num;
				return true;
			}
		}
		return false;
	}

	private void Stm32ControlCmd(string StartFileName, string StartFileArg, string workdir)
	{
		Process process = new Process();
		process.StartInfo.FileName = StartFileName;
		process.StartInfo.CreateNoWindow = true;
		process.StartInfo.UseShellExecute = false;
		process.StartInfo.RedirectStandardInput = true;
		process.StartInfo.RedirectStandardOutput = true;
		process.StartInfo.RedirectStandardError = true;
		process.StartInfo.WorkingDirectory = workdir;
		process.Start();
		process.StandardInput.WriteLine(StartFileArg);
		process.StandardInput.Close();
		Console.WriteLine(process.StandardOutput.ReadToEnd());
		process.WaitForExit();
		process.Close();
	}

	public void ThreadMethod1(object val)
	{
		Person person = (Person)val;
		Console.WriteLine(Thread.CurrentThread.Name);
		person.Flag = false;
		for (int i = person.startindex; i < person.stopindex; i++)
		{
			DESDLine[i] = DESDecrypt.Decrypt((string)LineList[i], Settings.Default.pa);
		}
		person.Flag = true;
	}

	private ushort Hxs_ComputeBinChecksum(string FilePath, string mcuname)
	{
		ushort num = 0;
		string text = null;
		text = FilePath;
		FileStream input = new FileStream(text, FileMode.Open, FileAccess.Read);
		BinaryReader binaryReader = new BinaryReader(input);
		byte[] array = binaryReader.ReadBytes((int)binaryReader.BaseStream.Length);
		binaryReader.Close();
		if (mcuname.Contains("28027") && array.Length != 131072)
		{
			return 0;
		}
		for (int i = 0; i < array.Length; i++)
		{
			num += array[i];
		}
		return num;
	}

	private uint[] Rx_ComputeBinChecksum(string FilePath, string mcuname)
	{
		uint[] array = new uint[2];
		uint num = 131072u;
		string text = null;
		text = FilePath;
		if (mcuname == "Rx24T")
		{
			num = 262144u;
		}
		else if (mcuname == "Rx23T5")
		{
			num = 131072u;
		}
		byte[] array2 = new byte[num];
		FileStream input = new FileStream(text, FileMode.Open, FileAccess.Read);
		BinaryReader binaryReader = new BinaryReader(input);
		byte[] array3 = binaryReader.ReadBytes((int)binaryReader.BaseStream.Length);
		binaryReader.Close();
		for (int i = 0; i < array2.Length; i++)
		{
			if (i < array3.Length)
			{
				array2[i] = array3[i];
			}
			else
			{
				array2[i] = byte.MaxValue;
			}
			if (EZCUBE2.Instance.Rx23T5_SDKFlag == 1)
			{
				if ((long)i >= 116736L && (long)i <= 118783L)
				{
					array[1] += array2[i];
				}
			}
			else if ((long)i >= 120832L && (long)i <= 122879L)
			{
				array[1] += array2[i];
			}
			array[0] += array2[i];
		}
		if (File.Exists(text))
		{
			File.Delete(text);
		}
		return array;
	}

	private ushort Bat_ComputeOutChecksum1(string FilePath, string mcuname)
	{
		//IL_05cb: Unknown result type (might be due to invalid IL or missing references)
		ushort num = 0;
		uint num2 = 65535u;
		uint num3 = 65536u;
		uint num4 = 4129u;
		uint num5 = 0u;
		uint num6 = 0u;
		byte b = 0;
		bool flag = false;
		bool flag2 = false;
		string text = null;
		string text2 = null;
		string text3 = null;
		text = "C:\\Ccs_base_test\\zwburn\\user_files\\ielftool.exe";
		text2 = FilePath;
		text3 = "C:\\Ccs_base_test\\zwburn\\user_files\\BurnOut.bin";
		if (mcuname == "BAT32G133")
		{
			num3 = 32768u;
		}
		else if (mcuname.Contains("BAT32G135"))
		{
			num3 = 65536u;
		}
		else if (mcuname == "BAT32G137")
		{
			num3 = 131072u;
		}
		else if (mcuname == "BAT32G139")
		{
			num3 = 262144u;
		}
		byte[] array = new byte[num3];
		if (File.Exists(text))
		{
			Process process = new Process();
			process.StartInfo.CreateNoWindow = true;
			process.StartInfo.UseShellExecute = false;
			process.StartInfo.FileName = text;
			process.StartInfo.Arguments = "--bin " + text2 + " " + text3;
			process.Start();
			process.WaitForExit();
			process.Close();
			FileStream input = new FileStream(text3, FileMode.Open, FileAccess.Read);
			BinaryReader binaryReader = new BinaryReader(input);
			byte[] array2 = binaryReader.ReadBytes((int)binaryReader.BaseStream.Length);
			binaryReader.Close();
			for (int i = 0; i < array.Length; i++)
			{
				if (i < array2.Length)
				{
					array[i] = array2[i];
				}
				else
				{
					array[i] = byte.MaxValue;
				}
			}
			if (mcuname.Contains("BAT32G135"))
			{
				int num7 = 0;
				bool flag3 = false;
				byte b2 = 0;
				ushort num8 = 0;
				for (int j = 0; j < 512; j++)
				{
					b2 += array[65024 + j];
					if (array[65024] < 21)
					{
						flag3 = false;
						break;
					}
					if (array[65024 + j] == byte.MaxValue)
					{
						num7++;
					}
					num8 += array[65024 + j];
					if (j > 50 && j < 254 && b2 > 0 && b2 == array[65024 + j + 1])
					{
						flag3 = true;
					}
					if (num7 >= 350)
					{
						flag3 = false;
						break;
					}
				}
				if (flag3)
				{
					BAT32G_EE_FLAG = true;
					flag3 = false;
					CheckSumGAT32G[1] = num8;
					uint num9 = num3;
					num3 -= 512;
					while (num9-- != 0)
					{
						b = array[num6++];
						for (num5 = 0u; num5 < 8; num5++)
						{
							flag = (num2 & 0x8000) != 0;
							flag2 = (b & 0x80) != 0;
							num2 = ((flag == flag2) ? (num2 << 1) : ((ushort)((num2 << 1) ^ num4)));
							b <<= 1;
						}
					}
					CheckSumGAT32G[2] = (ushort)num2;
					num2 = 65535u;
					num6 = 0u;
				}
				else
				{
					BAT32G_EE_FLAG = false;
				}
			}
			else if (mcuname == "BAT32G137")
			{
				int num10 = 0;
				bool flag4 = false;
				byte b3 = 0;
				ushort num11 = 0;
				for (int k = 0; k < 1024; k++)
				{
					byte b4 = array[130048 + k];
					if (b4 != byte.MaxValue)
					{
						b4 = 1;
					}
					b3 += array[130048 + k];
					if (array[130048 + k] == byte.MaxValue)
					{
						num10++;
					}
					num11 += array[130048 + k];
					if (k > 50 && k < 254 && b3 > 0 && b3 == array[130048 + k + 1])
					{
						flag4 = true;
					}
					if (num10 >= 512)
					{
						flag4 = false;
						break;
					}
				}
				if (flag4)
				{
					BAT32G_EE_FLAG = true;
					flag4 = false;
					CheckSumGAT32G[1] = num11;
					uint num12 = num3;
					num3 -= 1024;
					while (num12-- != 0)
					{
						b = array[num6++];
						for (num5 = 0u; num5 < 8; num5++)
						{
							flag = (num2 & 0x8000) != 0;
							flag2 = (b & 0x80) != 0;
							num2 = ((flag == flag2) ? (num2 << 1) : ((ushort)((num2 << 1) ^ num4)));
							b <<= 1;
						}
					}
					CheckSumGAT32G[2] = (ushort)num2;
					num2 = 65535u;
					num6 = 0u;
				}
				else
				{
					BAT32G_EE_FLAG = false;
				}
			}
			while (num3-- != 0)
			{
				b = array[num6++];
				for (num5 = 0u; num5 < 8; num5++)
				{
					flag = (num2 & 0x8000) != 0;
					flag2 = (b & 0x80) != 0;
					num2 = ((flag == flag2) ? (num2 << 1) : ((ushort)((num2 << 1) ^ num4)));
					b <<= 1;
				}
			}
			num = (ushort)num2;
			if (File.Exists(text3))
			{
				File.Delete(text3);
			}
			if (File.Exists(text2))
			{
				File.Delete(text2);
			}
			if (File.Exists("C:\\Ccs_base_test\\zwburn\\user_files\\BurnOut.sim"))
			{
				File.Delete("C:\\Ccs_base_test\\zwburn\\user_files\\BurnOut.sim");
			}
			return num;
		}
		MessageBox.Show("ielftool文件不存在,请使用最新版Mesburn");
		return 0;
	}

	private ushort Bat_ComputeOutChecksum(string FilePath, string mcuname)
	{
		//IL_0762: Unknown result type (might be due to invalid IL or missing references)
		ushort num = 0;
		uint num2 = 65535u;
		uint num3 = 65536u;
		uint num4 = 4129u;
		uint num5 = 0u;
		uint num6 = 0u;
		byte b = 0;
		bool flag = false;
		bool flag2 = false;
		string text = null;
		string text2 = null;
		string text3 = null;
		text = "C:\\Ccs_base_test\\zwburn\\user_files\\ielftool.exe";
		text2 = FilePath;
		text3 = "C:\\Ccs_base_test\\zwburn\\user_files\\BurnOut.bin";
		if (mcuname == "BAT32G133")
		{
			num3 = 32768u;
		}
		else if (mcuname.Contains("BAT32G135"))
		{
			num3 = 65536u;
		}
		else if (mcuname == "BAT32G137")
		{
			num3 = 131072u;
		}
		else if (mcuname == "BAT32G139")
		{
			num3 = 262144u;
		}
		byte[] array = new byte[num3];
		if (File.Exists(text))
		{
			Process process = new Process();
			process.StartInfo.CreateNoWindow = true;
			process.StartInfo.UseShellExecute = false;
			process.StartInfo.FileName = text;
			process.StartInfo.Arguments = "--bin " + text2 + " " + text3;
			process.Start();
			process.WaitForExit();
			process.Close();
			FileStream input = new FileStream(text3, FileMode.Open, FileAccess.Read);
			BinaryReader binaryReader = new BinaryReader(input);
			byte[] array2 = binaryReader.ReadBytes((int)binaryReader.BaseStream.Length);
			binaryReader.Close();
			for (int i = 0; i < array.Length; i++)
			{
				if (i < array2.Length)
				{
					array[i] = array2[i];
				}
				else
				{
					array[i] = byte.MaxValue;
				}
			}
			if (mcuname.Contains("BAT32G135"))
			{
				int num7 = 0;
				bool flag3 = false;
				byte b2 = 0;
				ushort num8 = 0;
				for (int j = 0; j < 512; j++)
				{
					b2 += array[65024 + j];
					if (array[65024] < 21)
					{
						flag3 = false;
						break;
					}
					if (array[65024 + j] == byte.MaxValue)
					{
						num7++;
					}
					num8 += array[65024 + j];
					if (j > 50 && j < 254 && b2 > 0 && b2 == array[65024 + j + 1])
					{
						flag3 = true;
					}
					if (num7 >= 350)
					{
						flag3 = false;
						break;
					}
				}
				if (flag3)
				{
					BAT32G_EE_FLAG = true;
					flag3 = false;
					CheckSumGAT32G[1] = num8;
					uint num9 = num3;
					num3 -= 512;
					while (num9-- != 0)
					{
						b = array[num6++];
						for (num5 = 0u; num5 < 8; num5++)
						{
							flag = (num2 & 0x8000) != 0;
							flag2 = (b & 0x80) != 0;
							num2 = ((flag == flag2) ? (num2 << 1) : ((ushort)((num2 << 1) ^ num4)));
							b <<= 1;
						}
					}
					CheckSumGAT32G[2] = (ushort)num2;
					num2 = 65535u;
					num6 = 0u;
				}
				else
				{
					BAT32G_EE_FLAG = false;
				}
			}
			else if (mcuname == "BAT32G137")
			{
				string input2 = ((LoadFilePath != null && LoadFilePath.Length != 0) ? Path.GetFileName(LoadFilePath[0]) : Path.GetFileName(FilePath));
				Match match = Regex.Match(input2, "inEE_0x([0-9A-Fa-f]{4})");
				ushort num10 = 0;
				for (int k = 0; k < 512; k++)
				{
					num10 += array[130560 + k];
				}
				bool flag4 = false;
				ushort num11 = 0;
				if (match.Success)
				{
					ushort num12 = Convert.ToUInt16(match.Groups[1].Value, 16);
					if (num12 == num10)
					{
						num11 = num10;
						((TextBoxBase)textBox1).AppendText("EESize:512\r\n");
					}
					else
					{
						num11 = num12;
						flag4 = true;
						((TextBoxBase)textBox1).AppendText("EESize:1024\r\n");
					}
				}
				else
				{
					((TextBoxBase)textBox1).AppendText("EESize:512\r\n");
					int num13 = 0;
					bool flag5 = false;
					byte b3 = 0;
					ushort num14 = 0;
					for (int l = 0; l < 512; l++)
					{
						b3 += array[130560 + l];
						if (array[130560] < 21)
						{
							flag5 = false;
							break;
						}
						if (array[130560 + l] == byte.MaxValue)
						{
							num13++;
						}
						num14 += array[130560 + l];
						if (l > 50 && l < 254 && b3 > 0 && b3 == array[130560 + l + 1])
						{
							flag5 = true;
						}
						if (num13 >= 350)
						{
							flag5 = false;
							break;
						}
					}
					if (flag5)
					{
						BAT32G_EE_FLAG = true;
						flag5 = false;
						CheckSumGAT32G[1] = num14;
						uint num15 = num3;
						num3 -= 512;
						while (num15-- != 0)
						{
							b = array[num6++];
							for (num5 = 0u; num5 < 8; num5++)
							{
								flag = (num2 & 0x8000) != 0;
								flag2 = (b & 0x80) != 0;
								num2 = ((flag == flag2) ? (num2 << 1) : ((ushort)((num2 << 1) ^ num4)));
								b <<= 1;
							}
						}
						CheckSumGAT32G[2] = (ushort)num2;
						num2 = 65535u;
						num6 = 0u;
					}
					else
					{
						BAT32G_EE_FLAG = false;
					}
				}
				if (match.Success)
				{
					BAT32G_EE_FLAG = true;
					CheckSumGAT32G[1] = num11;
					uint num16 = num3;
					num3 -= 512;
					while (num16-- != 0)
					{
						b = array[num6++];
						for (num5 = 0u; num5 < 8; num5++)
						{
							flag = (num2 & 0x8000) != 0;
							flag2 = (b & 0x80) != 0;
							num2 = ((flag == flag2) ? (num2 << 1) : ((ushort)((num2 << 1) ^ num4)));
							b <<= 1;
						}
					}
					CheckSumGAT32G[2] = (ushort)num2;
					num2 = 65535u;
					num6 = 0u;
				}
			}
			while (num3-- != 0)
			{
				b = array[num6++];
				for (num5 = 0u; num5 < 8; num5++)
				{
					flag = (num2 & 0x8000) != 0;
					flag2 = (b & 0x80) != 0;
					num2 = ((flag == flag2) ? (num2 << 1) : ((ushort)((num2 << 1) ^ num4)));
					b <<= 1;
				}
			}
			num = (ushort)num2;
			if (File.Exists(text3))
			{
				File.Delete(text3);
			}
			if (File.Exists(text2))
			{
				File.Delete(text2);
			}
			if (File.Exists("C:\\Ccs_base_test\\zwburn\\user_files\\BurnOut.sim"))
			{
				File.Delete("C:\\Ccs_base_test\\zwburn\\user_files\\BurnOut.sim");
			}
			return num;
		}
		MessageBox.Show("ielftool文件不存在,请使用最新版Mesburn");
		return 0;
	}

	private ushort Bat_ComputeHexChecksum(string FilePath, string mcuname)
	{
		int num = 0;
		ushort num2 = 0;
		uint num3 = 65535u;
		uint num4 = 65536u;
		uint num5 = 4129u;
		uint num6 = 0u;
		uint num7 = 0u;
		byte b = 0;
		bool flag = false;
		bool flag2 = false;
		if (mcuname == "BAT32G133")
		{
			num4 = 32768u;
		}
		else if (mcuname.Contains("BAT32G135"))
		{
			num4 = 65536u;
		}
		else if (mcuname.Contains("BAT32G137"))
		{
			num4 = 131072u;
		}
		else if (mcuname == "BAT32G139")
		{
			num4 = 262144u;
		}
		byte[] array = new byte[num4];
		for (int i = 0; i < array.Length; i++)
		{
			array[i] = byte.MaxValue;
		}
		string text = "";
		StreamReader streamReader = new StreamReader(FilePath);
		while (text != null)
		{
			text = streamReader.ReadLine();
			if (text == null || text.Equals(""))
			{
				continue;
			}
			switch (text.Substring(7, 2))
			{
			case "04":
			{
				string value3 = text.Substring(9, 4);
				int num10 = Convert.ToUInt16(value3, 16);
				num = 65536 * num10;
				break;
			}
			case "02":
			{
				string value4 = text.Substring(9, 4);
				num = Convert.ToUInt16(value4, 16);
				num *= 16;
				break;
			}
			case "00":
			{
				int num8 = Convert.ToUInt16(text.Substring(1, 2), 16);
				string value = text.Substring(3, 4);
				int num9 = Convert.ToUInt16(value, 16);
				for (int j = 0; j < num8 << 1; j += 2)
				{
					string value2 = text.Substring(9 + j, 2);
					array[num + num9++] = Convert.ToByte(value2, 16);
				}
				break;
			}
			}
		}
		streamReader.Close();
		if (mcuname.Contains("BAT32G135"))
		{
			int num11 = 0;
			bool flag3 = false;
			byte b2 = 0;
			ushort num12 = 0;
			for (int k = 0; k < 512; k++)
			{
				b2 += array[65024 + k];
				if (array[65024] < 38)
				{
					flag3 = false;
					break;
				}
				if (array[65024 + k] == byte.MaxValue)
				{
					num11++;
				}
				num12 += array[65024 + k];
				if (k > 50 && k < 254 && b2 > 0 && b2 == array[65024 + k + 1])
				{
					flag3 = true;
				}
				if (num11 >= 350)
				{
					flag3 = false;
					break;
				}
			}
			if (flag3)
			{
				BAT32G_EE_FLAG = true;
				flag3 = false;
				CheckSumGAT32G[1] = num12;
				uint num13 = num4;
				num4 -= 512;
				while (num13-- != 0)
				{
					b = array[num7++];
					for (num6 = 0u; num6 < 8; num6++)
					{
						flag = (num3 & 0x8000) != 0;
						flag2 = (b & 0x80) != 0;
						num3 = ((flag == flag2) ? (num3 << 1) : ((ushort)((num3 << 1) ^ num5)));
						b <<= 1;
					}
				}
				CheckSumGAT32G[2] = (ushort)num3;
				num3 = 65535u;
				num7 = 0u;
			}
			else
			{
				BAT32G_EE_FLAG = false;
			}
		}
		else if (mcuname.Contains("BAT32G137"))
		{
			int num14 = 0;
			bool flag4 = false;
			byte b3 = 0;
			ushort num15 = 0;
			for (int l = 0; l < 512; l++)
			{
				b3 += array[130560 + l];
				if (array[130560 + l] == byte.MaxValue)
				{
					num14++;
				}
				num15 += array[130560 + l];
				if (l > 50 && l < 254 && b3 > 0 && b3 == array[130560 + l + 1])
				{
					flag4 = true;
				}
				if (num14 >= 350)
				{
					flag4 = false;
					break;
				}
			}
			if (flag4)
			{
				BAT32G_EE_FLAG = true;
				flag4 = false;
				CheckSumGAT32G[1] = num15;
				uint num16 = num4;
				num4 -= 512;
				while (num16-- != 0)
				{
					b = array[num7++];
					for (num6 = 0u; num6 < 8; num6++)
					{
						flag = (num3 & 0x8000) != 0;
						flag2 = (b & 0x80) != 0;
						num3 = ((flag == flag2) ? (num3 << 1) : ((ushort)((num3 << 1) ^ num5)));
						b <<= 1;
					}
				}
				CheckSumGAT32G[2] = (ushort)num3;
				num3 = 65535u;
				num7 = 0u;
			}
			else
			{
				BAT32G_EE_FLAG = false;
			}
		}
		while (num4-- != 0)
		{
			b = array[num7++];
			for (num6 = 0u; num6 < 8; num6++)
			{
				flag = (num3 & 0x8000) != 0;
				flag2 = (b & 0x80) != 0;
				num3 = ((flag == flag2) ? (num3 << 1) : ((ushort)((num3 << 1) ^ num5)));
				b <<= 1;
			}
		}
		return (ushort)num3;
	}

	private ushort Fu_ComputeBinChecksum(string FilePath, string mcuname)
	{
		ushort num = 0;
		uint num2 = 65535u;
		uint num3 = 65536u;
		uint num4 = 4129u;
		uint num5 = 0u;
		uint num6 = 0u;
		int num7 = 0;
		byte b = 0;
		bool flag = false;
		bool flag2 = false;
		string text = null;
		text = FilePath;
		switch (mcuname)
		{
		case "FU6812":
			num3 = 16384u;
			break;
		case "FR38PIN":
			num3 = 16384u;
			break;
		case "WM48PIN1":
			num3 = 32768u;
			break;
		case "WM48PIN2":
			num3 = 32768u;
			break;
		case "FU6562T":
			num3 = 32768u;
			break;
		default:
			if (mcuname.Contains("FS9236AS"))
			{
				num7 = 128;
				num3 = 748u;
			}
			break;
		}
		byte[] array = new byte[num3];
		FileStream fileStream = new FileStream(text, FileMode.Open, FileAccess.Read);
		BinaryReader binaryReader = new BinaryReader(fileStream);
		byte[] array2 = binaryReader.ReadBytes((int)binaryReader.BaseStream.Length);
		fileStream.Close();
		binaryReader.Close();
		for (int i = 0; i < array.Length; i++)
		{
			if (num7 + i < array2.Length)
			{
				array[i] = array2[num7 + i];
			}
			else
			{
				array[i] = byte.MaxValue;
			}
		}
		while (num3-- != 0)
		{
			b = array[num6++];
			for (num5 = 0u; num5 < 8; num5++)
			{
				flag = (num2 & 0x8000) != 0;
				flag2 = (b & 0x80) != 0;
				num2 = ((flag == flag2) ? (num2 << 1) : ((ushort)((num2 << 1) ^ num4)));
				b <<= 1;
			}
		}
		return (ushort)num2;
	}

	public static uint CRC_Calc(byte[] pData, uint NumBytes, uint crc, uint Polynom)
	{
		int num = 0;
		do
		{
			byte b = pData[num++];
			int num2 = 8;
			do
			{
				byte b2 = (byte)(crc ^ b);
				crc >>= 1;
				if ((b2 & 1) != 0)
				{
					crc ^= Polynom;
				}
				b >>= 1;
			}
			while (--num2 > 0);
		}
		while (--NumBytes != 0);
		return crc;
	}

	private static uint JlinkCrc(string FilePath)
	{
		FileStream fileStream = new FileStream(FilePath, FileMode.Open, FileAccess.Read);
		BinaryReader binaryReader = new BinaryReader(fileStream);
		byte[] array = binaryReader.ReadBytes((int)binaryReader.BaseStream.Length);
		fileStream.Close();
		binaryReader.Close();
		return CRC_Calc(array, (uint)array.Length, 0u, 3988292384u);
	}

	private static void CopyFileForce(string source, string dest)
	{
		if (!File.Exists(source))
		{
			throw new FileNotFoundException("找不到源文件：" + source, source);
		}
		Exception innerException = null;
		for (int i = 0; i < 5; i++)
		{
			try
			{
				if (File.Exists(dest))
				{
					File.SetAttributes(dest, FileAttributes.Normal);
					File.Delete(dest);
				}
				File.Copy(source, dest, overwrite: true);
				return;
			}
			catch (UnauthorizedAccessException ex)
			{
				innerException = ex;
			}
			catch (IOException ex2)
			{
				innerException = ex2;
			}
			Thread.Sleep(200);
		}
		throw new IOException("无法写入文件：" + dest + "\r\n请检查该文件是否被其他程序占用、是否为只读，或目录是否有写权限。", innerException);
	}

	private void LoadMegFile(string[] a, bool FirstFlag)
	{
		//IL_03c1: Unknown result type (might be due to invalid IL or missing references)
		//IL_08c4: Unknown result type (might be due to invalid IL or missing references)
		//IL_089c: Unknown result type (might be due to invalid IL or missing references)
		//IL_07ee: Unknown result type (might be due to invalid IL or missing references)
		//IL_07ce: Unknown result type (might be due to invalid IL or missing references)
		//IL_150e: Unknown result type (might be due to invalid IL or missing references)
		//IL_0f45: Unknown result type (might be due to invalid IL or missing references)
		//IL_2acc: Unknown result type (might be due to invalid IL or missing references)
		//IL_2c31: Unknown result type (might be due to invalid IL or missing references)
		//IL_2c8b: Unknown result type (might be due to invalid IL or missing references)
		//IL_2c7c: Unknown result type (might be due to invalid IL or missing references)
		//IL_2359: Unknown result type (might be due to invalid IL or missing references)
		//IL_24c0: Unknown result type (might be due to invalid IL or missing references)
		ushort num = 0;
		BinLoadFlag = false;
		string text = "";
		string text2 = a[0].Substring(a[0].Length - 3, 3);
		if (FirstFlag)
		{
			DelectDspFile();
			((TextBoxBase)textBox1).AppendText(DateTime.Now.ToString() + "\r\n");
		}
		if (text2 == "xml")
		{
			if (FirstFlag)
			{
				int type_Flag = (((Control)ChipType).Text.Contains("FS030") ? 1 : 0);
				int[] array = EsBurn.EsGetXmlCheckSum(a[0], type_Flag);
				((TextBoxBase)textBox1).AppendText(a[0] + "\r\n");
				((Control)ChipType).Text = EsBurn.ExtractProgramData(a[0], "chip");
				((TextBoxBase)textBox1).AppendText("All File CheckSum:0x" + ((ushort)array[0]).ToString("X2") + "\r\n");
				((TextBoxBase)textBox1).AppendText("MCU File CheckSum:0x" + ((ushort)array[1]).ToString("X2") + "\r\n");
				((TextBoxBase)textBox1).AppendText("EE CheckSum:0x" + ((ushort)array[2]).ToString("X2") + "\r\n");
				((TextBoxBase)textBox1).AppendText("Before Merger All CheckSum:0x" + ((ushort)array[3]).ToString("X2") + "\r\n");
			}
			return;
		}
		if (text2 == "prj" && ((Control)ChipType).Text.Contains("SC"))
		{
			SocprjPath = a[0];
			ScChipType = ((Control)ChipType).Text;
			if (SocprjPath != SocProgrampath)
			{
				File.Copy(SocprjPath, SocProgrampath, overwrite: true);
				Thread thread = new Thread(() =>
				{
					ScRead();
				});
				thread.IsBackground = true;
				thread.Start();
				((TextBoxBase)textBox1).AppendText("prj文件加载成功");
			}
			return;
		}
		if (text2 == "Bin" || text2 == "bin" || text2 == "BIN")
		{
			BinLoadFlag = true;
			if (((Control)ChipType).Text.Contains("SWM"))
			{
				((TextBoxBase)textBox1).AppendText("BIN " + LoadFileSuccessText + "\r\n");
				((TextBoxBase)textBox1).AppendText("BIN CRC = 0x" + JlinkCrc(a[0]).ToString("X8") + "\r\n");
			}
			else if (((Control)ChipType).Text.Contains("FU") || ((Control)ChipType).Text.Contains("FR") || ((Control)ChipType).Text.Contains("WM") || ((Control)ChipType).Text.Contains("FS9236AS"))
			{
				string text3 = "C:\\Ccs_base_test\\fuburn\\test.bin";
				try
				{
					if (!string.Equals(Path.GetFullPath(a[0]), text3, StringComparison.OrdinalIgnoreCase))
					{
						File.Copy(a[0], text3, overwrite: true);
					}
				}
				catch (Exception ex)
				{
					((TextBoxBase)textBox1).AppendText("生成烧录文件失败: " + ex.Message + "\r\n");
					MessageBox.Show("生成烧录文件失败: " + ex.Message + "\r\nFailed to prepare the burn file", BurnFailText, (MessageBoxButtons)0, (MessageBoxIcon)16);
					return;
				}
				if (FirstFlag)
				{
					text = a[0].Substring(a[0].LastIndexOf("\\") + 1, a[0].LastIndexOf(".") - a[0].LastIndexOf("\\") - 1);
					((TextBoxBase)textBox1).AppendText("BIN " + LoadFileSuccessText + "\r\n");
					((TextBoxBase)textBox1).AppendText(text + "\r\n");
					CheckSumFU = Fu_ComputeBinChecksum("C:\\Ccs_base_test\\fuburn\\test.bin", ((Control)ChipType).Text);
					num = CheckSumFU;
					if (BAT32G_EE_FLAG)
					{
						((TextBoxBase)textBox1).AppendText("CodeFlash Cksum::0x" + num.ToString("X4") + "\r\n");
					}
					else
					{
						((TextBoxBase)textBox1).AppendText(CheckSumText + ":0x" + num.ToString("X4") + "\r\n");
					}
				}
				Settings.Default.UserCount = 1;
			}
			else if (((Control)ChipType).Text.Contains("24C"))
			{
				text = a[0].Substring(a[0].LastIndexOf("\\") + 1, a[0].LastIndexOf(".") - a[0].LastIndexOf("\\") - 1);
				if (FirstFlag)
				{
					((TextBoxBase)textBox1).AppendText("BIN " + LoadFileSuccessText + "\r\n");
					((TextBoxBase)textBox1).AppendText(text + "\r\n");
					LoadBinName = text;
					LoadBin(a[0]);
				}
			}
			else if (((Control)ChipType).Text.Contains("LKS32MC07"))
			{
				text = a[0].Substring(a[0].LastIndexOf("\\") + 1, a[0].LastIndexOf(".") - a[0].LastIndexOf("\\") - 1);
				int num2 = 0;
				byte[] array2 = File.ReadAllBytes(a[0]);
				num2 = (int)Crc32LKS(array2, array2.Length);
				byte[] array3 = new byte[131072];
				for (int num3 = 0; num3 < array3.Length; num3++)
				{
					array3[num3] = byte.MaxValue;
				}
				Array.Copy(array2, 0, array3, 0, Math.Min(array2.Length, array3.Length));
				lksFileCrc = Crc32LKS(array3, array3.Length);
				bool flag = ((Control)ChipType).Text.Contains("InEE");
				uint num4 = 0u;
				uint num5 = 0u;
				if (flag)
				{
					num4 = Crc32LKS(array3, 130048);
					int num6 = 130048;
					for (int num7 = num6; num7 < array3.Length; num7++)
					{
						num5 += array3[num7];
					}
				}
				string path = "C:\\Ccs_base_test\\readbinf.bin";
				File.WriteAllBytes(path, array2);
				if (FirstFlag)
				{
					((TextBoxBase)textBox1).AppendText("BIN File_CheckSum = 0x" + num2.ToString("X8") + "\r\n");
					if (flag)
					{
						((TextBoxBase)textBox1).AppendText("Main_CheckSum = 0x" + num4.ToString("X8") + "\r\n");
						((TextBoxBase)textBox1).AppendText("EE_CheckSum = 0x" + num5.ToString("X4") + "\r\n");
					}
					((TextBoxBase)textBox1).AppendText(text + "\r\n");
					((TextBoxBase)textBox1).AppendText("BIN " + LoadFileSuccessText + "\r\n");
				}
				if (File.Exists("C:\\Ccs_base_test\\test.bin"))
				{
					File.Delete("C:\\Ccs_base_test\\test.bin");
				}
				File.WriteAllBytes("C:\\Ccs_base_test\\test.bin", array3);
			}
			else if (Settings.Default.LanguageType == 0)
			{
				MessageBox.Show("未选择EE型号,请选择后再试");
				((TextBoxBase)textBox1).AppendText("未选择EE型号,请选择后再试\r\n");
			}
			else
			{
				MessageBox.Show("EE type not selected, select and try again");
				((TextBoxBase)textBox1).AppendText("EE type not selected, select and try again\r\n");
			}
			return;
		}
		if (text2 == "Hex" || text2 == "hex" || text2 == "HEX")
		{
			if (((Control)ChipType).Text.Trim().StartsWith("SC"))
			{
				HexLoadFlag = false;
				SocprjPath = "";
				if (FirstFlag)
				{
					if (Settings.Default.LanguageType == 0)
					{
						MessageBox.Show("SC系列芯片不支持HEX文件，请加载 .prj 工程文件或 .MEG 文件。", "文件格式不支持", (MessageBoxButtons)0, (MessageBoxIcon)16);
						((TextBoxBase)textBox1).AppendText("SC系列芯片不支持HEX文件，请加载 .prj 工程文件或 .MEG 文件。\r\n");
					}
					else
					{
						MessageBox.Show("SC series chips do not support HEX files. Please load a .prj project file or .MEG file.", "Unsupported File Format", (MessageBoxButtons)0, (MessageBoxIcon)16);
						((TextBoxBase)textBox1).AppendText("SC series chips do not support HEX files. Please load a .prj project file or .MEG file.\r\n");
					}
				}
				return;
			}
			HexLoadFlag = true;
			text = a[0].Substring(a[0].LastIndexOf("\\") + 1, a[0].LastIndexOf(".") - a[0].LastIndexOf("\\") - 1);
			Stm32FileHex[0] = a[0];
			burnfilepath = a[0];
			if (((Control)ChipType).Text.Contains("HXS") || ((Control)ChipType).Text.Contains("EDC") || ((Control)ChipType).Text.Contains("EDD"))
			{
				ushort num8 = (CheckSumHxs = LoadHxs320(a));
				if (FirstFlag)
				{
					((TextBoxBase)textBox1).AppendText("HEX " + LoadFileSuccessText + "\r\n");
					((TextBoxBase)textBox1).AppendText(text + "\r\n");
					((TextBoxBase)textBox1).AppendText(CheckSumText + ":0x" + num8.ToString("X4") + "\r\n");
					for (int num9 = 0; num9 < 30; num9++)
					{
						((TextBoxBase)textBox1).AppendText("-.");
					}
					((TextBoxBase)textBox1).AppendText("\r\n");
				}
			}
			else if (((Control)ChipType).Text.Contains("TMS"))
			{
				ushort num10 = LoadHexDsp(a);
				if (FirstFlag)
				{
					((TextBoxBase)textBox1).AppendText("HEX " + LoadFileSuccessText + "\r\n");
					((TextBoxBase)textBox1).AppendText(text + "\r\n");
					((TextBoxBase)textBox1).AppendText(CheckSumText + ":0x" + num10.ToString("X4") + "\r\n");
					for (int num11 = 0; num11 < 30; num11++)
					{
						((TextBoxBase)textBox1).AppendText("-.");
					}
					((TextBoxBase)textBox1).AppendText("\r\n");
				}
			}
			else if (((Control)ChipType).Text.Contains("R5F") || ((Control)ChipType).Text.Contains("R7F") || ((Control)ChipType).Text.Contains("Rx") || ((Control)ChipType).Text.Contains("RL") || ((Control)ChipType).Text.Contains("R5F526TBADFM"))
			{
				((Control)ReadChip).Enabled = !((Control)ChipType).Text.Contains("R7FA2L");
				uint[] array4 = new uint[2];
				array4 = EZCUBE2.Instance.LoadHex(a[0], AppDomain.CurrentDomain.BaseDirectory + "DriverInterface\\EZCUBE2\\" + ((Control)ChipType).Text + ".fcf");
				if (array4 != null)
				{
					if (FirstFlag)
					{
						((TextBoxBase)textBox1).AppendText("HEX " + LoadFileSuccessText + "\r\n");
						EZCUBE2.Instance.AppFileCksum(array4);
					}
					((TextBoxBase)textBox1).AppendText(text + "\r\n");
					if (((Control)ChipType).Text.Contains("Rx24T"))
					{
						((TextBoxBase)textBox1).AppendText("CodeFlash Cksum:0x" + array4[0].ToString("X8") + "\r\n");
						((TextBoxBase)textBox1).AppendText("DataFlash Cksum:0x" + array4[1].ToString("X4") + "\r\n");
					}
					else if (((Control)ChipType).Text.Contains("Rx23T5"))
					{
						((TextBoxBase)textBox1).AppendText("CodeFlash Cksum:0x" + array4[0].ToString("X8") + "\r\n");
						((TextBoxBase)textBox1).AppendText("DataFlash Cksum:0x" + array4[1].ToString("X4") + "\r\n");
						((TextBoxBase)textBox1).AppendText("Device Checksum:0x" + (array4[0] + array4[1]).ToString("X8") + "\r\n");
					}
					else if (((Control)ChipType).Text.Contains("FL") || ((Control)ChipType).Text.Contains("R5F"))
					{
						((TextBoxBase)textBox1).AppendText("CodeFlash Cksum:0x" + Convert.ToUInt16(array4[0] & 0xFFFF).ToString("X4") + "\r\n");
						if (((Control)ChipType).Text.Contains("R5F100FL") && array4.Length > 2)
						{
							((TextBoxBase)textBox1).AppendText("InnerEE Cksum:0x" + Convert.ToUInt16(array4[2] & 0xFFFF).ToString("X4") + "\r\n");
						}
						((TextBoxBase)textBox1).AppendText("DataFlash Cksum:0x" + Convert.ToUInt16(array4[1] & 0xFFFF).ToString("X4") + "\r\n");
					}
					else
					{
						((TextBoxBase)textBox1).AppendText("CodeFlash Cksum:0x" + Convert.ToUInt32(array4[0]).ToString("X8") + "\r\n");
						((TextBoxBase)textBox1).AppendText("DataFlash Cksum:0x" + Convert.ToUInt32(array4[1]).ToString("X8") + "\r\n");
					}
				}
				else if (!string.IsNullOrEmpty(EZCUBE2.Instance.LastErrorMessage))
				{
					((TextBoxBase)textBox1).AppendText(EZCUBE2.Instance.LastErrorMessage + "\r\n");
					MessageBox.Show(EZCUBE2.Instance.LastErrorMessage, "HEX 文件加载失败", (MessageBoxButtons)0, (MessageBoxIcon)16);
				}
			}
			else if (((Control)ChipType).Text.Contains("BAT32G137GH") || ((Control)ChipType).Text.Contains("BAT32G135"))
			{
				((Control)ReadChip).Enabled = true;
				((Control)CleanChip).Enabled = false;
				((Control)Remote_Protec).Enabled = false;
				HexLoadFlag = true;
				CopyFileForce(a[0], "C:\\Ccs_base_test\\zwburn\\user_files\\BurnOut.hex");
				text = a[0].Substring(a[0].LastIndexOf("\\") + 1, a[0].LastIndexOf(".") - a[0].LastIndexOf("\\") - 1);
				if (FirstFlag)
				{
					int num12 = 0;
					byte[] array5 = File.ReadAllBytes(a[0]);
					num12 = Bat_ComputeHexChecksum(a[0], ((Control)ChipType).Text);
					((TextBoxBase)textBox1).AppendText("Hex File CRC = 0x" + num12.ToString("X8") + "\r\n");
					((TextBoxBase)textBox1).AppendText(text + "\r\n");
					((TextBoxBase)textBox1).AppendText("Hex " + LoadFileSuccessText + "\r\n");
				}
			}
			else if (((Control)ChipType).Text.Contains("LKS32MC07"))
			{
				int num13 = 0;
				byte[] array6 = ReadIneeHexTobuff(a[0]);
				num13 = (int)(lksFileCrc = Crc32LKS(array6, array6.Length));
				string text4 = "C:\\Ccs_base_test\\readbinf.bin";
				File.WriteAllBytes(text4, array6);
				if (FirstFlag)
				{
					((TextBoxBase)textBox1).AppendText("Hex File CRC = 0x" + num13.ToString("X8") + "\r\n");
					((TextBoxBase)textBox1).AppendText(text + "\r\n");
					((TextBoxBase)textBox1).AppendText("HEX " + LoadFileSuccessText + "\r\n");
				}
				if (File.Exists("C:\\Ccs_base_test\\test.bin"))
				{
					File.Delete("C:\\Ccs_base_test\\test.bin");
				}
				File.Copy(text4, "C:\\Ccs_base_test\\test.bin", overwrite: true);
			}
			else
			{
				if (FirstFlag)
				{
					((TextBoxBase)textBox1).AppendText("HEX " + LoadFileSuccessText + "\r\n");
				}
				LoadHex(a, text);
			}
			return;
		}
		if (text2 == "Meg" || text2 == "meg" || text2 == "MEG")
		{
			HexLoadFlag = false;
			text = a[0].Substring(a[0].LastIndexOf("\\") + 1, a[0].LastIndexOf(".") - a[0].LastIndexOf("\\") - 1);
			if (FirstFlag)
			{
				((TextBoxBase)textBox1).AppendText("MEG " + LoadFileSuccessText + "\r\n");
				STM8_EE_FLAG = false;
			}
		}
		else
		{
			if (!(text2 == "Mec") && !(text2 == "mec") && !(text2 == "MEC"))
			{
				if (((Control)ChipType).Text.Contains("BAT32G") && text2.ToLower() == "out")
				{
					((Control)ReadChip).Enabled = false;
					((Control)CleanChip).Enabled = false;
					((Control)Remote_Protec).Enabled = false;
					HexLoadFlag = true;
					CopyFileForce(a[0], "C:\\Ccs_base_test\\zwburn\\user_files\\BurnOut.out");
					text = a[0].Substring(a[0].LastIndexOf("\\") + 1, a[0].LastIndexOf(".") - a[0].LastIndexOf("\\") - 1);
					if (FirstFlag)
					{
						num = Bat_ComputeOutChecksum("C:\\Ccs_base_test\\zwburn\\user_files\\BurnOut.out", ((Control)ChipType).Text);
						((TextBoxBase)textBox1).AppendText(text + "\r\n");
						((TextBoxBase)textBox1).AppendText("OUT " + LoadFileSuccessText + "\r\n");
						if (BAT32G_EE_FLAG)
						{
							CheckSumGAT32G[0] = num;
							((TextBoxBase)textBox1).AppendText("CodeFlash Cksum::0x" + CheckSumGAT32G[0].ToString("X4") + "\r\n");
							((TextBoxBase)textBox1).AppendText("DataFlash Cksum::0x" + CheckSumGAT32G[1].ToString("X4") + "\r\n");
							((TextBoxBase)textBox1).AppendText("Device Checksum: 0x" + CheckSumGAT32G[2].ToString("X4") + "\r\n");
						}
						else
						{
							((TextBoxBase)textBox1).AppendText(CheckSumText + ":0x" + num.ToString("X") + "\r\n");
						}
					}
				}
				else
				{
					((TextBoxBase)textBox1).AppendText(FileFormatFailText + "\r\n");
					if (FirstFlag)
					{
						MessageBox.Show(CheckFileFormatText, FileFormatFailText, (MessageBoxButtons)0, (MessageBoxIcon)16);
					}
				}
				return;
			}
			HexLoadFlag = false;
			text = a[0].Substring(a[0].LastIndexOf("\\") + 1, a[0].LastIndexOf(".") - a[0].LastIndexOf("\\") - 1);
			if (FirstFlag)
			{
				((TextBoxBase)textBox1).AppendText("MEC " + LoadFileSuccessText + "\r\n");
				STM8_EE_FLAG = false;
			}
		}
		((TextBoxBase)textBox1).ScrollToCaret();
		StreamReader streamReader = new StreamReader(a[0]);
		DESDLine = new ArrayList();
		LineList = new ArrayList();
		string text5 = "";
		while (text5 != null)
		{
			text5 = streamReader.ReadLine();
			switch (text2)
			{
			case "Mec":
			case "mec":
			case "MEC":
				if (text5 == "InEE_BinFileName_Star")
				{
					text5 = null;
				}
				break;
			}
			if (text5 != null && !text5.Equals(""))
			{
				LineList.Add(text5);
				DESDLine.Add(null);
			}
		}
		streamReader.Close();
		Parallel.For(0, LineList.Count, (int i) =>
		{
			DESDLine[i] = DESDecrypt.Decrypt((string)LineList[i], Settings.Default.pa);
		});
		long.TryParse((string)DESDLine[0], out var result);
		int.TryParse((string)DESDLine[1], out var result2);
		string text6 = (string)DESDLine[4];
		int result3;
		if (text6.Contains(":10"))
		{
			result3 = 180;
			Ver2_2Flag = true;
		}
		else
		{
			Ver2_2Flag = false;
			int.TryParse((string)DESDLine[3], out result3);
			key7 = (string)DESDLine[4];
			key6 = (string)DESDLine[5];
			key5 = (string)DESDLine[6];
			key4 = (string)DESDLine[7];
		}
		int num14 = 0;
		ushort[] array7 = new ushort[65536];
		ushort[] array8 = new ushort[32768];
		ushort[] array9 = new ushort[65536];
		if (FirstFlag)
		{
			string text7 = (string)DESDLine[2];
			((Control)ChipType).Text = text7;
			if (text7 == "FU6813L")
			{
				((Control)ChipType).Text = "WM48PIN1";
			}
			if (text7 == "FU6815L")
			{
				((Control)ChipType).Text = "WM48PIN2";
			}
			if (text7 == "FU6862Q")
			{
				((Control)ChipType).Text = "FR38PIN";
			}
			if (((Control)ChipType).Text.Contains("ES") || ((Control)ChipType).Text.Contains("FS030"))
			{
				string text8 = null;
				for (int num15 = 8; num15 < DESDLine.Count; num15++)
				{
					text8 = (string)DESDLine[num15];
				}
				if (text8 == null)
				{
					((TextBoxBase)textBox1).Clear();
					return;
				}
				byte[] buffer = Convert.FromBase64String(text8);
				FileStream output = new FileStream("C:\\Ccs_base_test\\ESburn.xml", FileMode.OpenOrCreate);
				BinaryWriter binaryWriter = new BinaryWriter(output);
				binaryWriter.Write(buffer);
				binaryWriter.Close();
				((TextBoxBase)textBox1).AppendText("\r\n" + DateTime.Now.ToString() + "ES MEG文件加载成功\r\n");
				int type_Flag2 = (((Control)ChipType).Text.Contains("FS030") ? 1 : 0);
				int[] array10 = EsBurn.EsGetXmlCheckSum("C:\\Ccs_base_test\\ESburn.xml", type_Flag2);
				((Control)ChipType).Text = EsBurn.ExtractProgramData(a[0], "chip");
				((TextBoxBase)textBox1).AppendText("All File CheckSum:0x" + ((ushort)array10[0]).ToString("X2") + "\r\n");
				((TextBoxBase)textBox1).AppendText("MCU File CheckSum:0x" + ((ushort)array10[1]).ToString("X2") + "\r\n");
				((TextBoxBase)textBox1).AppendText("EE CheckSum:0x" + ((ushort)array10[2]).ToString("X2") + "\r\n");
				((TextBoxBase)textBox1).AppendText("Before Merger All CheckSum:0x" + ((ushort)array10[3]).ToString("X2") + "\r\n");
				return;
			}
			if (((Control)ChipType).Text.Contains("SWM"))
			{
				((Control)ReadChip).Enabled = false;
				((Control)CleanChip).Enabled = false;
				((Control)Remote_Protec).Enabled = false;
				string text9 = null;
				string text10 = null;
				string text11 = null;
				if ((string)DESDLine[8] == "0x00000000" && (string)DESDLine[10] == "0x70000000" && DESDLine.Count >= 12)
				{
					text10 = (string)DESDLine[9];
					text11 = (string)DESDLine[11];
					byte[] buffer2 = Convert.FromBase64String(text10);
					FileStream output2 = new FileStream("C:\\Ccs_base_test\\SWM\\App.bin", FileMode.Create);
					BinaryWriter binaryWriter2 = new BinaryWriter(output2);
					binaryWriter2.Write(buffer2);
					binaryWriter2.Close();
					byte[] buffer3 = Convert.FromBase64String(text11);
					FileStream output3 = new FileStream("C:\\Ccs_base_test\\SWM\\Res.bin", FileMode.Create);
					BinaryWriter binaryWriter3 = new BinaryWriter(output3);
					binaryWriter3.Write(buffer3);
					binaryWriter3.Close();
				}
			}
			else if (((Control)ChipType).Text.Contains("TMS") || ((Control)ChipType).Text.Contains("HXS") || ((Control)ChipType).Text.Contains("EDC") || ((Control)ChipType).Text.Contains("EDD"))
			{
				((Control)ReadChip).Enabled = true;
				((Control)CleanChip).Enabled = false;
				((Control)Remote_Protec).Enabled = false;
			}
			else
			{
				if (((Control)ChipType).Text.Contains("STM32") || ((Control)ChipType).Text.Contains("BAT32G") || ((Control)ChipType).Text.Contains("FU") || ((Control)ChipType).Text.Contains("FS9236AS") || ((Control)ChipType).Text.Contains("FR") || ((Control)ChipType).Text.Contains("WM") || ((Control)ChipType).Text.Contains("R7FA2L"))
				{
					((Control)ReadChip).Enabled = ((Control)ChipType).Text.Contains("BAT32G137GH") || ((Control)ChipType).Text.Contains("BAT32G135") || ((Control)ChipType).Text.Contains("FS9236AS") || ((Control)ChipType).Text.Contains("FU6562T");
				}
				else
				{
					((Control)ReadChip).Enabled = true;
				}
				((Control)CleanChip).Enabled = false;
				((Control)Remote_Protec).Enabled = false;
				if (((Control)ChipType).Text.Contains("ST") || ((Control)ChipType).Text.Contains("BAT"))
				{
					stlink.Setting(((Control)ChipType).Text, ref FilePath);
					TypeInit();
				}
			}
			for (int num16 = 0; num16 <= 65535; num16++)
			{
				array9[num16] = ushort.MaxValue;
				if (num16 < 32768)
				{
					array8[num16] = ushort.MaxValue;
				}
				else
				{
					array7[num16] = ushort.MaxValue;
				}
			}
		}
		if (((Control)ChipType).Text.Contains("SWM"))
		{
			((TextBoxBase)textBox1).AppendText("APP CRC = 0x" + JlinkCrc("C:\\Ccs_base_test\\SWM\\App.bin").ToString("X8") + "\r\n");
			((TextBoxBase)textBox1).AppendText("RES CRC = 0x" + JlinkCrc("C:\\Ccs_base_test\\SWM\\Res.bin").ToString("X8") + "\r\n");
			return;
		}
		if (((Control)ChipType).Text.Contains("ES") || ((Control)ChipType).Text.Contains("FS030"))
		{
			string text12 = null;
			for (int num17 = 8; num17 < DESDLine.Count; num17++)
			{
				text12 = (string)DESDLine[num17];
			}
			if (text12 == null)
			{
				((TextBoxBase)textBox1).Clear();
				return;
			}
			byte[] buffer4 = Convert.FromBase64String(text12);
			FileStream output4 = new FileStream("C:\\Ccs_base_test\\ESburn.xml", FileMode.OpenOrCreate);
			BinaryWriter binaryWriter4 = new BinaryWriter(output4);
			binaryWriter4.Write(buffer4);
			binaryWriter4.Close();
		}
		else if (((Control)ChipType).Text.Contains("HXS") || ((Control)ChipType).Text.Contains("EDC") || ((Control)ChipType).Text.Contains("EDD"))
		{
			if (!File.Exists("c:\\Ccs_base_test\\test.bin"))
			{
				StreamWriter streamWriter = new StreamWriter("c:\\Ccs_base_test\\test.bin");
				for (int num18 = 8; num18 < DESDLine.Count; num18++)
				{
					streamWriter.WriteLine((string)DESDLine[num18]);
				}
				streamWriter.Close();
			}
		}
		else if ((((Control)ChipType).Text.Contains("FU") || ((Control)ChipType).Text.Contains("FS9236AS") || ((Control)ChipType).Text.Contains("FR") || ((Control)ChipType).Text.Contains("WM")) && text2.ToLower() == "meg")
		{
			string text13 = null;
			for (int num19 = 8; num19 < DESDLine.Count; num19++)
			{
				text13 = (string)DESDLine[num19];
			}
			if (text13 == null)
			{
				((TextBoxBase)textBox1).Clear();
				return;
			}
			byte[] buffer5 = Convert.FromBase64String(text13);
			FileStream output5 = new FileStream("C:\\Ccs_base_test\\fuburn\\test.bin", FileMode.Create);
			BinaryWriter binaryWriter5 = new BinaryWriter(output5);
			binaryWriter5.Write(buffer5);
			binaryWriter5.Close();
		}
		else if (((Control)ChipType).Text.Contains("24C") && text2.ToLower() == "meg")
		{
			string text14 = null;
			for (int num20 = 8; num20 < DESDLine.Count; num20++)
			{
				text14 = (string)DESDLine[num20];
			}
			if (text14 == null)
			{
				((TextBoxBase)textBox1).Clear();
				return;
			}
			byte[] buffer6 = Convert.FromBase64String(text14);
			FileStream output6 = new FileStream("C:\\Ccs_base_test\\test1.bin", FileMode.Create);
			BinaryWriter binaryWriter6 = new BinaryWriter(output6);
			binaryWriter6.Write(buffer6);
			binaryWriter6.Close();
			if (FirstFlag)
			{
				LoadBin("C:\\Ccs_base_test\\test1.bin");
			}
			FirstFlag = false;
			if (File.Exists("C:\\Ccs_base_test\\test1.bin"))
			{
				AbsoluteFile absoluteFile = new AbsoluteFile();
				absoluteFile.DeleteErrorEvent += Dfile_DeleteErrorEvent;
				absoluteFile.FinishDeleteFileEvent += Dfile_FinishDeleteFileEvent;
				dfileThread = new Thread(absoluteFile.DoAbsoluteDeleteFile);
				dfileThread.IsBackground = true;
				dfileThread.Start("C:\\Ccs_base_test\\test1.bin");
			}
		}
		else if (((Control)ChipType).Text.Contains("BAT32G") && text2.ToLower() == "meg")
		{
			string text15 = null;
			for (int num21 = 8; num21 < DESDLine.Count; num21++)
			{
				text15 = (string)DESDLine[num21];
			}
			if (text15 == null)
			{
				((TextBoxBase)textBox1).Clear();
				return;
			}
			byte[] buffer7 = Convert.FromBase64String(text15);
			if (File.Exists("C:\\Ccs_base_test\\zwburn\\user_files\\BurnOut.out"))
			{
				File.SetAttributes("C:\\Ccs_base_test\\zwburn\\user_files\\BurnOut.out", FileAttributes.Normal);
			}
			FileStream output7 = new FileStream("C:\\Ccs_base_test\\zwburn\\user_files\\BurnOut.out", FileMode.Create);
			BinaryWriter binaryWriter7 = new BinaryWriter(output7);
			binaryWriter7.Write(buffer7);
			binaryWriter7.Close();
		}
		else if (((Control)ChipType).Text.Contains("STM32") && (text2 == "Meg" || text2 == "meg" || text2 == "MEG"))
		{
			StreamWriter streamWriter2 = new StreamWriter("c:\\Ccs_base_test\\test.hex");
			for (int num22 = 8; num22 < DESDLine.Count; num22++)
			{
				streamWriter2.WriteLine((string)DESDLine[num22]);
			}
			streamWriter2.Close();
			if (!File.Exists("c:\\Ccs_base_test\\test.hex"))
			{
				MessageBox.Show("加载文件失败");
				return;
			}
			Stm32FileHex[0] = "c:\\Ccs_base_test\\test.hex";
			if (FirstFlag)
			{
				LoadHex(Stm32FileHex, text);
			}
			FirstFlag = false;
		}
		else if (((Control)ChipType).Text.Contains("LKS32MC07") && (text2 == "Meg" || text2 == "meg" || text2 == "MEG"))
		{
			StreamWriter streamWriter3 = new StreamWriter("c:\\Ccs_base_test\\test.hex");
			for (int num23 = 8; num23 < DESDLine.Count; num23++)
			{
				streamWriter3.WriteLine((string)DESDLine[num23]);
			}
			streamWriter3.Close();
			byte[] array11 = ReadIneeHexTobuff("c:\\Ccs_base_test\\test.hex");
			File.WriteAllBytes("c:\\Ccs_base_test\\test.bin", array11);
			checksum = Crc32LKS(array11, array11.Length);
			lksFileCrc = checksum;
			((TextBoxBase)textBox1).AppendText("MEG File CRC = 0x" + checksum.ToString("X8") + "\r\n");
			((TextBoxBase)textBox1).AppendText(text + "\r\n");
			if (!File.Exists("c:\\Ccs_base_test\\test.bin"))
			{
				MessageBox.Show("加载文件失败");
				return;
			}
			Stm32FileHex[0] = "c:\\Ccs_base_test\\test.bin";
		}
		else if ((((Control)ChipType).Text.Contains("R5F") || ((Control)ChipType).Text.Contains("R7F") || ((Control)ChipType).Text.Contains("Rx")) && (text2 == "Mec" || text2 == "mec" || text2 == "MEC"))
		{
			text5 = "";
			bool flag2 = false;
			streamReader = new StreamReader(a[0]);
			DESDLine.RemoveRange(DESDLine.Count - 1, 1);
			while (text5 != null)
			{
				text5 = streamReader.ReadLine();
				if (text5 == "InEE_HexFileName_Star")
				{
					flag2 = true;
				}
				else if (flag2 && text5 != null && !text5.Equals(""))
				{
					DESDLine.Add(text5);
				}
			}
			streamReader.Close();
			StreamWriter streamWriter4 = new StreamWriter("c:\\Ccs_base_test\\test.hex");
			int num24 = 0;
			if (Ver2_2Flag)
			{
				STM8_CurrentIndex = 3;
			}
			else
			{
				STM8_CurrentIndex = 8;
			}
			for (num24 = STM8_CurrentIndex; num24 < DESDLine.Count; num24++)
			{
				streamWriter4.WriteLine((string)DESDLine[num24]);
			}
			streamWriter4.Close();
		}
		else if ((((Control)ChipType).Text.Contains("R5F") || ((Control)ChipType).Text.Contains("R7F") || ((Control)ChipType).Text.Contains("Rx")) && (text2 == "Meg" || text2 == "meg" || text2 == "MEG"))
		{
			StreamWriter streamWriter5 = new StreamWriter("c:\\Ccs_base_test\\test.hex");
			int num25 = 0;
			if (Ver2_2Flag)
			{
				STM8_CurrentIndex = 3;
			}
			else
			{
				STM8_CurrentIndex = 8;
			}
			for (num25 = STM8_CurrentIndex; num25 < DESDLine.Count; num25++)
			{
				streamWriter5.WriteLine((string)DESDLine[num25]);
			}
			streamWriter5.Close();
		}
		else
		{
			switch (text2)
			{
			case "Meg":
			case "meg":
			case "MEG":
				if (((Control)ChipType).Text.Contains("SC"))
				{
					goto case "prj";
				}
				goto default;
			case "prj":
				HexLoadFlag = false;
				SocprjPath = a[0];
				ScChipType = ((Control)ChipType).Text;
				if (SocprjPath != SocProgrampath)
				{
					string text16 = null;
					for (int num26 = 8; num26 < DESDLine.Count; num26++)
					{
						text16 = (string)DESDLine[num26];
					}
					if (text16 == null)
					{
						((TextBoxBase)textBox1).Clear();
						return;
					}
					byte[] buffer8 = Convert.FromBase64String(text16);
					FileStream output8 = new FileStream("C:\\Ccs_base_test\\program\\SocBurn.socprj", FileMode.OpenOrCreate);
					BinaryWriter binaryWriter8 = new BinaryWriter(output8);
					binaryWriter8.Write(buffer8);
					binaryWriter8.Close();
					FirstFlag = false;
					SocprjPath = a[0];
					Thread thread2 = new Thread(() =>
					{
						ScRead();
					});
					thread2.IsBackground = true;
					thread2.Start();
				}
				break;
			default:
				if (((Control)ChipType).Text.Contains("STM8"))
				{
					if (!Search_STM8(DESDLine))
					{
						break;
					}
					if (STM8_EE_FLAG)
					{
						StreamWriter streamWriter6 = new StreamWriter(Environment.CurrentDirectory + "\\test_ee.hex");
						for (int num27 = STM8_EE_CurrentIndex; num27 < STM8_CurrentIndex; num27++)
						{
							streamWriter6.WriteLine((string)DESDLine[num27]);
						}
						streamWriter6.Close();
					}
					StreamWriter streamWriter7 = new StreamWriter("c:\\Ccs_base_test\\test.hex");
					for (int num28 = STM8_CurrentIndex; num28 < DESDLine.Count; num28++)
					{
						streamWriter7.WriteLine((string)DESDLine[num28]);
					}
					streamWriter7.Close();
				}
				else if (((Control)ChipType).Text.Contains("TMS"))
				{
					StreamWriter streamWriter8 = new StreamWriter("c:\\Ccs_base_test\\test.hex");
					for (int num29 = 8; num29 < DESDLine.Count; num29++)
					{
						streamWriter8.WriteLine((string)DESDLine[num29]);
						string text17 = (string)DESDLine[num29];
					}
					streamWriter8.Close();
				}
				break;
			}
		}
		if (((Control)ChipType).Text.Contains("TMS") & FirstFlag)
		{
			ArrayList data = new ArrayList(DESDLine.GetRange(8, DESDLine.Count - 8));
			num = CheckSumDSP(data);
		}
		if (result + (DateTime.Now.AddDays(result3).Ticks - DateTime.Now.Ticks) < DateTime.Now.Ticks && result3 != 36000)
		{
			MessageBox.Show(LookForMeText, BurnFileOutTimeText, (MessageBoxButtons)0, (MessageBoxIcon)64);
			if (File.Exists(FilePath + "\\mbc.bin"))
			{
				GetDataMdb(FilePath + "\\mbc.bin", out MdbIndex, result, out var _, out var SearchOKFlag);
				if (SearchOKFlag)
				{
					DeleteDataMdb(FilePath + "\\mbc.bin", result.ToString());
				}
			}
			Settings.Default.UserCount = 0;
			((SettingsBase)Settings.Default).Save();
			if (FirstFlag)
			{
				((TextBoxBase)textBox1).AppendText("MEG" + BurnFileOutTimeText + "\r\n");
				for (int num30 = 0; num30 < 30; num30++)
				{
					((TextBoxBase)textBox1).AppendText("-.");
				}
				((TextBoxBase)textBox1).AppendText("\r\n");
			}
			return;
		}
		if (result + (DateTime.Now.AddDays(result3 - 3).Ticks - DateTime.Now.Ticks) < DateTime.Now.Ticks && result3 != 36000)
		{
			((TextBoxBase)textBox1).AppendText(BurnFileOutTimeTipsText3Day + "\r\n");
			MessageBox.Show(BurnFileOutTimeTipsText3Day);
		}
		if (!File.Exists(FilePath + "\\mbc.bin"))
		{
			if (Settings.Default.LanguageType == 0)
			{
				MessageBox.Show(FilePath + "\\mbc.bin 关键文件丢失,请联系MEGMEET");
			}
			else
			{
				MessageBox.Show("Key files missing, please contact MEGMEET");
			}
			((Form)this).Close();
		}
		GetDataMdb(FilePath + "\\mbc.bin", out MdbIndex, result, out var BurnCount2, out var SearchOKFlag2);
		if (!SearchOKFlag2)
		{
			InsertDataMdb(CreatTime: new DateTime(result), dbName: FilePath + "\\mbc.bin", FileName: text, McuType: ((Control)ChipType).Text, TimeSp: result.ToString(), BurnCount: result2);
			Settings.Default.InternetTime = result;
			Settings.Default.UserCount = result2;
			((SettingsBase)Settings.Default).Save();
		}
		else
		{
			Settings.Default.InternetTime = result;
			Settings.Default.UserCount = BurnCount2;
			if (!FirstFlag && BurnCount2 != 0 && !((Control)ChipType).Text.Contains("SC"))
			{
				if (((Control)ChipType).Text.Contains("ES") || ((Control)ChipType).Text.Contains("FS030") || ((Control)ChipType).Text.Contains("TMS") || ((Control)ChipType).Text.Contains("STM32") || ((Control)ChipType).Text.Contains("BAT32G") || ((Control)ChipType).Text.Contains("LKS32MC07"))
				{
					ModDataMdb(FilePath + "\\mbc.bin", result.ToString(), BurnCount2 - 1);
					Settings.Default.UserCount = BurnCount2 - 1;
					((SettingsBase)Settings.Default).Save();
				}
				else if (BurnOkFlag)
				{
					BurnOkFlag = false;
					ModDataMdb(FilePath + "\\mbc.bin", result.ToString(), BurnCount2 - 1);
					Settings.Default.UserCount = BurnCount2 - 1;
					((SettingsBase)Settings.Default).Save();
				}
			}
			((SettingsBase)Settings.Default).Save();
		}
		((TextBoxBase)textBox1).AppendText(FileCountText + " " + Settings.Default.UserCount + "\r\n");
		if (((Control)ChipType).Text.Contains("HXS") || ((Control)ChipType).Text.Contains("EDC") || ((Control)ChipType).Text.Contains("EDD"))
		{
			if (FirstFlag)
			{
				ushort checkSumHxs = LoadHxs320(new string[1] { "c:\\Ccs_base_test\\test.bin" });
				CheckSumHxs = checkSumHxs;
				((TextBoxBase)textBox1).AppendText(CheckSumText + ":0x" + CheckSumHxs.ToString("X4") + "\r\n");
			}
		}
		else if (((Control)ChipType).Text.Contains("FU") || ((Control)ChipType).Text.Contains("FS9236AS") || ((Control)ChipType).Text.Contains("FR") || ((Control)ChipType).Text.Contains("WM"))
		{
			if (FirstFlag)
			{
				((TextBoxBase)textBox1).AppendText(text + "\r\n");
				CheckSumFU = Fu_ComputeBinChecksum("C:\\Ccs_base_test\\fuburn\\test.bin", ((Control)ChipType).Text);
				num = CheckSumFU;
				if (BAT32G_EE_FLAG)
				{
					((TextBoxBase)textBox1).AppendText("CodeFlash Cksum::0x" + num.ToString("X4") + "\r\n");
				}
				else
				{
					((TextBoxBase)textBox1).AppendText(CheckSumText + ":0x" + num.ToString("X4") + "\r\n");
				}
			}
		}
		else if (((Control)ChipType).Text.Contains("BAT32G"))
		{
			if (FirstFlag)
			{
				num = Bat_ComputeOutChecksum("C:\\Ccs_base_test\\zwburn\\user_files\\BurnOut.out", ((Control)ChipType).Text);
				((TextBoxBase)textBox1).AppendText(text + "\r\n");
				if (BAT32G_EE_FLAG)
				{
					CheckSumGAT32G[0] = num;
					((TextBoxBase)textBox1).AppendText("CodeFlash Cksum::0x" + CheckSumGAT32G[0].ToString("X4") + "\r\n");
					((TextBoxBase)textBox1).AppendText("DataFlash Cksum::0x" + CheckSumGAT32G[1].ToString("X4") + "\r\n");
					((TextBoxBase)textBox1).AppendText("Device Checksum: 0x" + CheckSumGAT32G[2].ToString("X4") + "\r\n");
				}
				else
				{
					((TextBoxBase)textBox1).AppendText(CheckSumText + ":0x" + num.ToString("X") + "\r\n");
				}
			}
		}
		else if (((Control)ChipType).Text.Contains("TMS"))
		{
			if (FirstFlag)
			{
				((TextBoxBase)textBox1).AppendText(text + "\r\n");
				((TextBoxBase)textBox1).AppendText(CheckSumText + ":0x" + num.ToString("X4") + "\r\n");
			}
		}
		else if (((Control)ChipType).Text.Contains("STM8"))
		{
			stlink.GetIdFunc("PROGRAM MEMORY");
			if (stlink.LoadFileFunc("c:\\Ccs_base_test\\test.hex") == 1)
			{
				stlink.CheckSumFunc(ref FileSum, ref MemSum);
				if (FirstFlag)
				{
					((TextBoxBase)textBox1).AppendText(text + "\r\n");
					((TextBoxBase)textBox1).AppendText(CheckSumText + " ST:0x" + FileSum.ToString("X") + "\r\n");
				}
			}
			if (STM8_EE_FLAG)
			{
				stlink.GetIdFunc("DATA MEMORY");
				if (stlink.LoadFileFunc(Environment.CurrentDirectory + "\\test_ee.hex") == 1)
				{
					stlink.CheckSumFunc(ref FileSum, ref MemSum);
					if (FirstFlag)
					{
						((TextBoxBase)textBox1).AppendText(CheckSumText + " EE:0x" + FileSum.ToString("X") + "\r\n");
					}
				}
			}
			stlink.GetIdFunc("PROGRAM MEMORY");
		}
		else if (((Control)ChipType).Text.Contains("R5F") || ((Control)ChipType).Text.Contains("R7F") || ((Control)ChipType).Text.Contains("Rx"))
		{
			uint[] array12 = new uint[2];
			array12 = EZCUBE2.Instance.LoadHex("c:\\Ccs_base_test\\test.hex", AppDomain.CurrentDomain.BaseDirectory + "DriverInterface\\EZCUBE2\\" + ((Control)ChipType).Text + ".fcf");
			if (array12 != null && FirstFlag)
			{
				EZCUBE2.Instance.AppFileCksum(array12);
				((TextBoxBase)textBox1).AppendText(text + "\r\n");
				if (((Control)ChipType).Text.Contains("Rx24T"))
				{
					((TextBoxBase)textBox1).AppendText("CodeFlash Cksum:0x" + array12[0].ToString("X8") + "\r\n");
					((TextBoxBase)textBox1).AppendText("DataFlash Cksum:0x" + array12[1].ToString("X4") + "\r\n");
				}
				else if (((Control)ChipType).Text.Contains("Rx23T5"))
				{
					((TextBoxBase)textBox1).AppendText("CodeFlash Cksum:0x" + array12[0].ToString("X8") + "\r\n");
					((TextBoxBase)textBox1).AppendText("DataFlash Cksum:0x" + array12[1].ToString("X4") + "\r\n");
					((TextBoxBase)textBox1).AppendText("Device Checksum: 0x" + (array12[0] + array12[1]).ToString("X8") + "\r\n");
				}
				else if (((Control)ChipType).Text.Contains("R7FA2L1AB") || ((Control)ChipType).Text.Contains("R5F"))
				{
					((TextBoxBase)textBox1).AppendText("CodeFlash Cksum:0x" + (array12[0] & 0xFFFF).ToString("X4") + "\r\n");
					((TextBoxBase)textBox1).AppendText("DataFlash Cksum:0x" + (array12[1] & 0xFFFF).ToString("X4") + "\r\n");
				}
				else
				{
					((TextBoxBase)textBox1).AppendText("CodeFlash Cksum:0x" + array12[0].ToString("X8") + "\r\n");
					((TextBoxBase)textBox1).AppendText("DataFlash Cksum:0x" + array12[1].ToString("X8") + "\r\n");
				}
			}
		}
		else if (!((Control)ChipType).Text.Contains("LKS32MC07"))
		{
		}
		if (FirstFlag)
		{
			for (int num31 = 0; num31 < 30; num31++)
			{
				((TextBoxBase)textBox1).AppendText("-.");
			}
			((TextBoxBase)textBox1).AppendText("\r\n");
		}
	}

	private void ScRead()
	{
		string text = "";
		if (!ScChipType.Contains("SC32"))
		{
			if (T.PluginInit(ScPath, ref text))
			{
				Console.WriteLine("\r\n" + DateTime.Now.ToString() + ":Reading CRC...");
				TextBox1AsynchronousAppend("\r\n" + DateTime.Now.ToString() + ":Reading CRC...");
				if (T.PluginReadProjectCRCForC51(SocProgrampath, ref text))
				{
					TextBox1AsynchronousAppend("\r\nRead ProjectCRC succ:" + text + "\r\n");
					Console.WriteLine("\r\nRead ProjectCRC succ:" + text + "\r\n");
				}
				else
				{
					TextBox1AsynchronousAppend("\r\nRead ProjectCRC error:" + text + "\r\n");
					Console.WriteLine("\r\nRead ProjectCRC error:" + text + "\r\n");
				}
				if (ScChipType.Contains("SC95R503M28U") || ScChipType.Contains("SC95F8675") || ScChipType.Contains("SC95F8616B") || ScChipType.Contains("SC95R503M28U") || ScChipType.Contains("SC92F8003B"))
				{
					uint num = 0u;
					if (ScChipType.Contains("SC95F8675") || ScChipType.Contains("SC95F8616B"))
					{
						num = 65536u;
					}
					if (ScChipType.Contains("SC95R503M28U"))
					{
						num = 32768u;
					}
					if (ScChipType.Contains("SC92F8003B"))
					{
						num = 16384u;
					}
					if (T.PluginReadROMCRCForC51(SocProgrampath, num, ref text))
					{
						TextBox1AsynchronousAppend("Read APPROM File CRC succ:" + text + "\r\n");
						Console.WriteLine("Read APPROM File CRC succ:" + text + "\r\n");
					}
					else
					{
						((TextBoxBase)textBox1).AppendText("Read APPROM File CRC error:" + text + "\r\n");
						Console.WriteLine("Read APPROM File CRC error:" + text + "\r\n");
					}
				}
				else if (T.PluginReadFileCRCForARM(SocProgrampath, 1, ref text))
				{
					TextBox1AsynchronousAppend("Read APPROM File CRC succ:" + text + "\r\n");
					Console.WriteLine("Read APPROM File CRC succ:" + text + "\r\n");
				}
				else
				{
					((TextBoxBase)textBox1).AppendText("Read APPROM File CRC error:" + text + "\r\n");
					Console.WriteLine("Read APPROM File CRC error:" + text + "\r\n");
				}
			}
		}
		else if (ScChipType.Contains("SC32") && T.PluginInit(ScPath, ref text))
		{
			TextBox1AsynchronousAppend("\r\n" + DateTime.Now.ToString() + ":Reading CRC...");
			Console.WriteLine("\r\n" + DateTime.Now.ToString() + ":Reading CRC...");
			if (T.PluginReadProjectCRCForARM(SocProgrampath, ref text))
			{
				TextBox1AsynchronousAppend("\r\nRead ProjectCRC succ:" + text + "\r\n");
				Console.WriteLine("\r\nRead ProjectCRC succ:" + text + "\r\n");
			}
			else
			{
				TextBox1AsynchronousAppend("\r\nRead ProjectCRC error:" + text + "\r\n");
				Console.WriteLine("\r\nRead ProjectCRC error:" + text + "\r\n");
			}
			if (ScChipType.Contains("SC32R803TR8") || ScChipType.Contains("SC32M155C6") || ScChipType.Contains("SC32F10GS7") || ScChipType.Contains("SC32R602") || ScChipType.Contains("SC32F12TK9") || ScChipType.Contains("SC32L14TR8"))
			{
				uint num2 = 0u;
				if (ScChipType.Contains("SC32R803TR8"))
				{
					num2 = 262144u;
				}
				if (ScChipType.Contains("SC32M155C6") || ScChipType.Contains("SC32R602"))
				{
					num2 = 65536u;
				}
				if (ScChipType.Contains("SC32F10GS7"))
				{
					num2 = 131072u;
				}
				if (ScChipType.Contains("SC32F12TK9"))
				{
					num2 = 524288u;
				}
				if (ScChipType.Contains("SC32L14TR8"))
				{
					num2 = 262144u;
				}
				if (T.PluginReadROMCRCForARM(SocProgrampath, num2, ref text))
				{
					TextBox1AsynchronousAppend("Read APPROM File CRC succ:" + text + "\r\n");
					Console.WriteLine("Read APPROM File CRC succ:" + text + "\r\n");
				}
				else
				{
					((TextBoxBase)textBox1).AppendText("Read APPROM File CRC error:" + text + "\r\n");
					Console.WriteLine("Read APPROM File CRC error:" + text + "\r\n");
				}
			}
			else if (T.PluginReadFileCRCForARM(SocProgrampath, 1, ref text))
			{
				TextBox1AsynchronousAppend("Read APPROM File CRC succ:" + text + "\r\n");
				Console.WriteLine("Read APPROM File CRC succ:" + text + "\r\n");
			}
			else
			{
				((TextBoxBase)textBox1).AppendText("Read APPROM File CRC error:" + text + "\r\n");
				Console.WriteLine("Read APPROM File CRC error:" + text + "\r\n");
			}
		}
		DelectDspFile();
	}

	private void LoadBin(string path)
	{
		FileStream fileStream = new FileStream(path, FileMode.Open, FileAccess.Read);
		BinaryReader binaryReader = new BinaryReader(fileStream);
		long num = 0L;
		Bytebuff = binaryReader.ReadBytes((int)binaryReader.BaseStream.Length);
		binaryReader.Close();
		fileStream.Close();
		for (int i = 0; i < Bytebuff.Length; i++)
		{
			num += Bytebuff[i];
		}
		LoadBinCheckSum = num;
		for (int j = 0; j <= 12; j++)
		{
			if ((double)(Bytebuff.Length * 8 / 1024) == Math.Pow(2.0, j))
			{
				EEnum = j;
			}
		}
		if (Settings.Default.LanguageType == 0)
		{
			((TextBoxBase)textBox1).AppendText("文件校验码:0x" + num.ToString("X4") + "\r\n");
		}
		else
		{
			((TextBoxBase)textBox1).AppendText("FileSum:0x" + num.ToString("X4") + "\r\n");
		}
		for (int k = 0; k < 30; k++)
		{
			((TextBoxBase)textBox1).AppendText("-.");
		}
		((TextBoxBase)textBox1).AppendText("\r\n");
	}

	public static uint Crc32LKS(byte[] pbuf, int size)
	{
		uint num = uint.MaxValue;
		int num2 = size / 4;
		for (uint num3 = 0u; num3 < num2; num3++)
		{
			uint num4 = (uint)(pbuf[num3 * 4] | (pbuf[num3 * 4 + 1] << 8) | (pbuf[num3 * 4 + 2] << 16) | (pbuf[num3 * 4 + 3] << 24));
			uint num5 = 2147483648u;
			for (uint num6 = 0u; num6 < 32; num6++)
			{
				if ((num & 0x80000000u) != 0)
				{
					num <<= 1;
					num ^= 0x4C11DB7;
				}
				else
				{
					num <<= 1;
				}
				if ((num4 & num5) != 0)
				{
					num ^= 0x4C11DB7;
				}
				num5 >>= 1;
			}
		}
		return num;
	}

	private byte[] ReadIneeHexTobuff(string FilePath)
	{
		uint num = 0u;
		string text = "";
		uint num2 = 0u;
		uint num3 = 0u;
		for (int i = 0; i < IneeHexBuff.Length; i++)
		{
			IneeHexBuff[i] = byte.MaxValue;
		}
		using (StreamReader streamReader = new StreamReader(FilePath))
		{
			while ((text = streamReader.ReadLine()) != null)
			{
				num++;
				if (string.IsNullOrEmpty(text))
				{
					continue;
				}
				int num4 = 0;
				string text2 = text.Substring(7, 2);
				switch (text2)
				{
				case "04":
				{
					string value = text.Substring(9, 4);
					num2 = (uint)(Convert.ToUInt16(value, 16) << 16);
					continue;
				}
				case "02":
				{
					string value2 = text.Substring(9, 4);
					num2 = (uint)(Convert.ToUInt16(value2, 16) << 4);
					continue;
				}
				case "00":
				{
					int num5 = Convert.ToUInt16(text.Substring(1, 2), 16);
					int num6 = Convert.ToUInt16(text.Substring(3, 4), 16);
					int num7 = (int)(num2 + num6);
					for (int j = 0; j < num5; j++)
					{
						byte b = Convert.ToByte(text.Substring(9 + j * 2, 2), 16);
						if (num7 + j < IneeHexBuff.Length)
						{
							IneeHexBuff[num7 + j] = b;
						}
					}
					continue;
				}
				case "01":
					break;
				default:
					if (!(text2 == "05"))
					{
					}
					continue;
				case "03":
					continue;
				}
				break;
			}
		}
		string path = "C:\\Ccs_base_test\\read.bin";
		File.WriteAllBytes(path, IneeHexBuff);
		return IneeHexBuff;
	}

	private void TypeInit()
	{
		if (((Control)ChipType).Text.Contains("STM8"))
		{
			switch (((Control)ChipType).Text.Substring(((Control)ChipType).Text.Length - 1, 1))
			{
			case "2":
				Romsize = 4.002f;
				FillZeroPath = FilePath + "\\zero\\4Kzero.hex";
				break;
			case "3":
				Romsize = 8.002f;
				FillZeroPath = FilePath + "\\zero\\8Kzero.hex";
				break;
			case "4":
				Romsize = 16.002f;
				FillZeroPath = FilePath + "\\zero\\16Kzero.hex";
				break;
			case "6":
				Romsize = 32.002f;
				FillZeroPath = FilePath + "\\zero\\32Kzero.hex";
				break;
			case "8":
				Romsize = 64.002f;
				FillZeroPath = FilePath + "\\zero\\64Kzero.hex";
				break;
			case "B":
				Romsize = 128.002f;
				FillZeroPath = FilePath + "\\zero\\128Kzero.hex";
				break;
			}
		}
	}

	private void linkLabel1_Click(object sender, EventArgs e)
	{
	}

	private void ChangeFileLanguage(bool LanguageType)
	{
		StreamWriter streamWriter = new StreamWriter("C:\\Ccs_base_test\\program\\setting.ini");
		if (LanguageType)
		{
			SetFile = "[Setting]\r\nLanguage=简体中文";
		}
		else
		{
			SetFile = "[Setting]\r\nLanguage=English";
		}
		streamWriter.WriteLine(SetFile);
		streamWriter.Close();
	}

	private void ChineseMenuItem_Click(object sender, EventArgs e)
	{
		Thread.CurrentThread.CurrentUICulture = new CultureInfo("zh-CHS");
		Settings.Default.LanguageType = 0;
		((SettingsBase)Settings.Default).Save();
		UpDataUILanguage();
		ChangeFileLanguage(LanguageType: true);
	}

	private void EnglishMenuItem_Click(object sender, EventArgs e)
	{
		Thread.CurrentThread.CurrentUICulture = new CultureInfo("en-US");
		Settings.Default.LanguageType = 1;
		((SettingsBase)Settings.Default).Save();
		UpDataUILanguage();
		ChangeFileLanguage(LanguageType: false);
	}

	private void ReadUniqueID_Click(object sender, EventArgs e)
	{
		uint num = 0u;
		byte[] array = new byte[12];
		stlink.CloseComFunc();
		for (int i = 0; i < 12; i++)
		{
			num = ((!((Control)ChipType).Text.Contains("003") && !((Control)ChipType).Text.Contains("103")) ? stlink.ReadAreaFunc(18637 + i, ref array[i]) : stlink.ReadAreaFunc(18533 + i, ref array[i]));
		}
		stlink.CloseComFunc();
		if (num >= 1)
		{
			((TextBoxBase)textBox1).AppendText(DateTime.Now.ToString() + "\r\n");
			if (Settings.Default.LanguageType == 0)
			{
				((TextBoxBase)textBox1).AppendText("读取全球唯一ID成功\r\n");
				((TextBoxBase)textBox1).AppendText("全球唯一ID:0x" + array[0].ToString("X2") + array[1].ToString("X2") + array[2].ToString("X2") + array[3].ToString("X2") + array[4].ToString("X2") + array[5].ToString("X2") + array[6].ToString("X2") + array[7].ToString("X2") + array[8].ToString("X2") + array[9].ToString("X2") + array[10].ToString("X2") + array[11].ToString("X2") + ",读取成功\r\n");
			}
			else
			{
				((TextBoxBase)textBox1).AppendText("Read UID successful\r\n");
				((TextBoxBase)textBox1).AppendText("UID:0x" + array[0].ToString("X2") + array[1].ToString("X2") + array[2].ToString("X2") + array[3].ToString("X2") + array[4].ToString("X2") + array[5].ToString("X2") + array[6].ToString("X2") + array[7].ToString("X2") + array[8].ToString("X2") + array[9].ToString("X2") + array[10].ToString("X2") + array[11].ToString("X2") + ",Read successful\r\n");
			}
			for (int j = 0; j < 30; j++)
			{
				((TextBoxBase)textBox1).AppendText("-.");
			}
			((TextBoxBase)textBox1).AppendText("\r\n");
			return;
		}
		int textLength = ((TextBoxBase)textBox1).TextLength;
		((TextBoxBase)textBox1).AppendText(DateTime.Now.ToString() + "\r\n");
		if (Settings.Default.LanguageType == 0)
		{
			((TextBoxBase)textBox1).AppendText("读取全球唯一ID失败\r\n");
			((TextBoxBase)textBox1).AppendText("全球唯一ID:0x" + array[0].ToString("X2") + array[1].ToString("X2") + array[2].ToString("X2") + array[3].ToString("X2") + array[4].ToString("X2") + array[5].ToString("X2") + array[6].ToString("X2") + array[7].ToString("X2") + array[8].ToString("X2") + array[9].ToString("X2") + array[10].ToString("X2") + array[11].ToString("X2") + ",读取失败\r\n");
		}
		else
		{
			((TextBoxBase)textBox1).AppendText("Read UID failed\r\n");
			((TextBoxBase)textBox1).AppendText("UID:0x" + array[0].ToString("X2") + array[1].ToString("X2") + array[2].ToString("X2") + array[3].ToString("X2") + array[4].ToString("X2") + array[5].ToString("X2") + array[6].ToString("X2") + array[7].ToString("X2") + array[8].ToString("X2") + array[9].ToString("X2") + array[10].ToString("X2") + array[11].ToString("X2") + ",Read failed\r\n");
		}
		for (int k = 0; k < 30; k++)
		{
			((TextBoxBase)textBox1).AppendText("-.");
		}
		((TextBoxBase)textBox1).AppendText("\r\n");
		int textLength2 = ((TextBoxBase)textBox1).TextLength;
		((TextBoxBase)textBox1).Select(textLength, textLength2);
		textBox1.SelectionColor = Color.Red;
	}

	private void TextBox1_TextChanged(object sender, EventArgs e)
	{
		((TextBoxBase)textBox1).SelectionStart = ((Control)textBox1).Text.Length;
		((TextBoxBase)textBox1).ScrollToCaret();
	}

	private void ReadBinLogic()
	{
		//IL_0128: Unknown result type (might be due to invalid IL or missing references)
		//IL_0119: Unknown result type (might be due to invalid IL or missing references)
		if (((Control)ChipType).Text.Contains("24C"))
		{
			if (((ListControl)ChipType).SelectedIndex == 4)
			{
				CurrentEEtype = EEPROM_TYPE.ID_24C16;
				AT24C10 = 1u;
			}
			else if (((ListControl)ChipType).SelectedIndex == 5)
			{
				CurrentEEtype = EEPROM_TYPE.ID_24C16;
			}
			else if (((ListControl)ChipType).SelectedIndex == 6)
			{
				CurrentEEtype = EEPROM_TYPE.ID_24C32;
			}
			else if (((ListControl)ChipType).SelectedIndex == 7)
			{
				CurrentEEtype = EEPROM_TYPE.ID_24C64;
			}
			else if (((ListControl)ChipType).SelectedIndex == 8)
			{
				CurrentEEtype = EEPROM_TYPE.ID_24C256;
			}
			else if (((ListControl)ChipType).SelectedIndex == 9)
			{
				CurrentEEtype = EEPROM_TYPE.ID_24C1024;
			}
			else
			{
				CurrentEEtype = (EEPROM_TYPE)((ListControl)ChipType).SelectedIndex;
			}
			long num = CH341OpenDevice(0);
			double num2 = Math.Pow(2.0, (double)CurrentEEtype);
			int num3 = (int)num2 * 1024 / 8;
			byte[] array = new byte[num3];
			bool flag = CH341ReadEEPROM(0, CurrentEEtype, 0, num3, ref array[0]);
			CH341CloseDevice(0);
			long num4 = 0L;
			if (AT24C10 == 1)
			{
				AT24C10 = 0u;
				num3 = 1536;
			}
			for (int i = 0; i < num3; i++)
			{
				num4 += array[i];
			}
			BurnBinCheckSum = num4;
			((TextBoxBase)textBox1).AppendText(DateTime.Now.ToString() + "\r\n");
			if (Settings.Default.LanguageType == 0)
			{
				((TextBoxBase)textBox1).AppendText("EE读取校验码:0x" + BurnBinCheckSum.ToString("X4") + "\r\n");
			}
			else
			{
				((TextBoxBase)textBox1).AppendText("Read EESum:0x" + BurnBinCheckSum.ToString("X4") + "\r\n");
			}
			for (int j = 0; j < 30; j++)
			{
				((TextBoxBase)textBox1).AppendText("-.");
			}
			((TextBoxBase)textBox1).AppendText("\r\n");
		}
		else if (Settings.Default.LanguageType == 0)
		{
			MessageBox.Show("未选择EE型号");
		}
		else
		{
			MessageBox.Show("EE type not selected");
		}
	}

	private void ReadBin()
	{
		Task task = new Task(() =>
		{
			Console.WriteLine("Background task is running...");
			Thread.Sleep(4000);
			Console.WriteLine("Background task completed.");
		});
		task.Start();
		Console.WriteLine("Main thread continues to run...");
		if (Settings.Default.LanguageType == 0)
		{
			((TextBoxBase)textBox1).AppendText("正在读取中，请稍等...\r\n");
		}
		else
		{
			((TextBoxBase)textBox1).AppendText("Reading in progress, please wait...\r\n");
		}
		task.Wait();
		ReadBinLogic();
		Console.WriteLine("All tasks have been completed.");
	}

	private void ReadHexDsp()
	{
		DspBurnIndex = 0;
		string startFileName = "c:\\Ccs_base_test\\DebugServer\\bin\\DSLite.exe";
		string text = "C:\\Ccs_base_test\\" + ((Control)ChipType).Text + ".ccxml";
		string text2 = "c:\\Ccs_base_test\\generate.bin";
		if (((Control)ChipType).Text.Contains("TMS320F2800135"))
		{
			startFileName = "c:\\Ccs_base_test\\ccs_base\\DebugServer\\bin\\DSLite.exe";
			if (StrburntoosName == "XDS110")
			{
				Error4pinFlag = -2;
				text = "C:\\Ccs_base_test\\f2800135.ccxml";
			}
			else
			{
				text = "C:\\Ccs_base_test\\" + ((Control)ChipType).Text + ".ccxml";
			}
		}
		if (((Control)ChipType).Text.Contains("TMS320F2800137"))
		{
			startFileName = "c:\\Ccs_base_test\\ccs_base\\DebugServer\\bin\\DSLite.exe";
			if (StrburntoosName == "XDS110")
			{
				Error4pinFlag = -3;
				text = "C:\\Ccs_base_test\\f2800137.ccxml";
			}
			else
			{
				text = "C:\\Ccs_base_test\\" + ((Control)ChipType).Text + ".ccxml";
			}
		}
		if (StrburntoosName == "XDS110")
		{
			if (((Control)ChipType).Text.Contains("TMS320F28023"))
			{
				text = "C:\\Ccs_base_test\\f28023.ccxml";
			}
			else if (((Control)ChipType).Text.Contains("TMS320F28034"))
			{
				text = "C:\\Ccs_base_test\\f28034.ccxml";
			}
			else if (((Control)ChipType).Text.Contains("TMS320F280025"))
			{
				text = "C:\\Ccs_base_test\\f280025.ccxml";
				Error4pinFlag = -1;
			}
		}
		StreamWriter streamWriter = new StreamWriter(text2);
		if (((Control)ChipType).Text.Contains("TMS320F280025") || ((Control)ChipType).Text.Contains("TMS320F2800135") || ((Control)ChipType).Text.Contains("TMS320F2800137"))
		{
			if (StrburntoosName == "XDS110")
			{
				SetFile = "{\"Texas Instruments XDS110 USB Debug Probe/C28xx_CPU1\":{}}";
			}
			else if (StrburntoosName == "XDS100v3")
			{
				SetFile = "{\"Texas Instruments XDS100v3 USB Debug Probe/C28xx_CPU1\":{}}";
			}
			else if (StrburntoosName == "DSP")
			{
				SetFile = "{\"Texas Instruments XDS100v2 USB Debug Probe/C28xx_CPU1\":{}}";
			}
		}
		else if (StrburntoosName == "XDS110")
		{
			SetFile = "{\"Texas Instruments XDS110 USB Debug Probe/C28xx\":{\"FlashKey7\":\"" + key7 + "\",\"FlashKey6\":\"" + key6 + "\",\"FlashKey5\":\"" + key5 + "\",\"FlashKey4\":\"" + key4 + "\"}}";
		}
		else if (StrburntoosName == "XDS100v3")
		{
			SetFile = "{\"Texas Instruments XDS100v2 USB Debug Probe/C28xx\":{\"FlashKey7\":\"" + key7 + "\",\"FlashKey6\":\"" + key6 + "\",\"FlashKey5\":\"" + key5 + "\",\"FlashKey4\":\"" + key4 + "\"}}";
		}
		else if (StrburntoosName == "DSP")
		{
			SetFile = "{\"Texas Instruments XDS100v2 USB Debug Probe/C28xx\":{\"FlashKey7\":\"" + key7 + "\",\"FlashKey6\":\"" + key6 + "\",\"FlashKey5\":\"" + key5 + "\",\"FlashKey4\":\"" + key4 + "\"}}";
		}
		streamWriter.WriteLine(SetFile);
		streamWriter.Close();
		RealAction(startFileName, "flash -c " + text + " -l " + text2 + " -u -a CalculateChecksum");
		if (Settings.Default.LanguageType == 0)
		{
			((TextBoxBase)textBox1).AppendText("正在读取中，请耐心等待\r\n");
			((TextBoxBase)textBox1).AppendText("读取过程中，请勿动烧录线或断电\r\n");
		}
		else
		{
			((TextBoxBase)textBox1).AppendText("Reading in progress, please wait\r\n");
			((TextBoxBase)textBox1).AppendText("Do not move the burn wire or power off during reading\r\n");
		}
		progressBar1.Value = 40;
	}

	private ushort CheckSumHXS320(ArrayList Data)
	{
		ushort num = 0;
		uint num2 = 0u;
		int num3 = 0;
		int num4 = 0;
		if (((Control)ChipType).Text.Contains("HXS320F28027"))
		{
			num4 = 128;
		}
		else if (((Control)ChipType).Text.Contains("280025"))
		{
			num4 = 256;
		}
		else if (((Control)ChipType).Text.Contains("2800137"))
		{
			num4 = 256;
		}
		ushort[] array = new ushort[num4 * 1024];
		for (int i = 0; i < array.Length; i++)
		{
			array[i] = 255;
		}
		for (int j = 0; j < Data.Count; j++)
		{
			string text = (string)Data[j];
			string value = text.Substring(1, 2);
			ushort num5 = Convert.ToUInt16(value, 16);
			string value2 = text.Substring(3, 4);
			ushort num6 = Convert.ToUInt16(value2, 16);
			string value3 = text.Substring(7, 2);
			ushort num7 = Convert.ToUInt16(value3, 16);
			if (((Control)ChipType).Text.Contains("HXS320F28027"))
			{
				if (num7 == 4)
				{
					string value4 = text.Substring(9, 4);
					switch (Convert.ToUInt16(value4, 16))
					{
					case 124:
						num3 = 1;
						break;
					case 125:
						num3 = 2;
						break;
					}
				}
			}
			else if ((((Control)ChipType).Text.Contains("280025") || ((Control)ChipType).Text.Contains("2800137")) && num7 == 4)
			{
				string value5 = text.Substring(9, 4);
				switch (Convert.ToUInt16(value5, 16))
				{
				case 96:
					num3 = 1;
					break;
				case 97:
					num3 = 2;
					break;
				case 98:
					num3 = 3;
					break;
				case 99:
					num3 = 4;
					break;
				case ushort.MaxValue:
					num3 = 5;
					break;
				}
			}
			if (num7 != 0)
			{
				num5 = 0;
			}
			for (int k = 0; k < num5; k++)
			{
				string value6 = text.Substring(9 + k * 2, 2);
				switch (num3)
				{
				case 1:
					array[num6 + k] = Convert.ToUInt16(value6, 16);
					break;
				case 2:
					array[65536 + num6 + k] = Convert.ToUInt16(value6, 16);
					break;
				case 3:
					array[131072 + num6 + k] = Convert.ToUInt16(value6, 16);
					break;
				case 4:
					array[196608 + num6 + k] = Convert.ToUInt16(value6, 16);
					break;
				}
			}
		}
		for (int l = 0; l < array.Length; l++)
		{
			num += array[l];
			num2 += array[l];
		}
		return num;
	}

	public static uint ParseExtendedLinearAddressBase(string hexLine)
	{
		if (string.IsNullOrEmpty(hexLine) || !hexLine.StartsWith(":") || hexLine.Length < 11)
		{
			throw new ArgumentException("Invalid HEX line format");
		}
		string text = hexLine.Substring(7, 2);
		if (text != "04")
		{
			throw new ArgumentException("Not an extended linear address record");
		}
		string value = hexLine.Substring(9, 4);
		uint num = Convert.ToUInt32(value, 16);
		return num << 16;
	}

	private ushort CheckSumDSP(ArrayList Data)
	{
		int num = 0;
		int num2 = 0;
		ushort[] array = new ushort[65536];
		ushort[] array2 = new ushort[32768];
		ushort[] array3 = new ushort[65536];
		ushort[] array4 = new ushort[262144];
		for (int i = 0; i <= 65535; i++)
		{
			array3[i] = ushort.MaxValue;
			if (i < 32768)
			{
				array2[i] = ushort.MaxValue;
			}
			else
			{
				array[i] = ushort.MaxValue;
			}
		}
		for (int j = 0; j <= 131071; j++)
		{
			array4[j] = ushort.MaxValue;
		}
		StreamWriter streamWriter = new StreamWriter("c:\\Ccs_base_test\\test.hex");
		for (int k = 0; k < Data.Count; k++)
		{
			string text = (string)Data[k];
			streamWriter.WriteLine(text);
			if (((string)Data[k]).Contains(":02000004"))
			{
				OffsetAddr = ParseExtendedLinearAddressBase((string)Data[k]) - BaseAddr;
				Expand_bytes++;
			}
			long num3;
			if (k + 1 < Data.Count)
			{
				string text2 = (string)Data[k + 1];
				string value = text2.Substring(3, 4);
				num3 = Convert.ToUInt32(value, 16);
			}
			else
			{
				num3 = 0L;
			}
			string value2 = text.Substring(1, 2);
			long num4 = Convert.ToUInt32(value2, 16);
			string value3 = text.Substring(3, 4);
			long num5 = Convert.ToUInt32(value3, 16);
			string value4 = text.Substring(7, 2);
			long num6 = Convert.ToUInt32(value4, 16);
			if (((Control)ChipType).Text.Contains("TMS320F2800137"))
			{
				if (num6 == 4 && num3 == 0)
				{
					num2 = 4;
				}
			}
			else if (((Control)ChipType).Text.Contains("TMS320F280025") || ((Control)ChipType).Text.Contains("TMS320F2800135"))
			{
				if (num6 == 4 && num3 == 0)
				{
					num2 = 3;
				}
			}
			else if (num6 == 4)
			{
				if (num3 == 32768)
				{
					num2 = 1;
				}
				else if (num3 == 0L || num3 == 32640)
				{
					num2 = 2;
				}
			}
			if (num6 != 0)
			{
				num4 = 0L;
			}
			for (int l = 0; l < num4 / 2; l++)
			{
				string value5 = text.Substring(9 + l * 4, 4);
				switch (num2)
				{
				case 1:
					array[num5 + l] = Convert.ToUInt16(value5, 16);
					break;
				case 2:
					array2[num5 + l] = Convert.ToUInt16(value5, 16);
					break;
				case 3:
					array3[num5 + l] = Convert.ToUInt16(value5, 16);
					break;
				case 4:
					array4[num5 + l + OffsetAddr] = Convert.ToUInt16(value5, 16);
					break;
				}
				long num7 = num5 + l;
				long num8 = num7;
				long num9 = num8 - 32764;
				if ((ulong)num9 <= 3uL)
				{
					switch ((int)num9)
					{
					case 0:
						key4 = value5;
						break;
					case 1:
						key5 = value5;
						break;
					case 2:
						key6 = value5;
						break;
					case 3:
						key7 = value5;
						break;
					}
				}
			}
		}
		streamWriter.Close();
		byte[] array5 = new byte[2097152];
		for (int m = 0; m < array4.Length; m++)
		{
			array5[m * 2] = (byte)(array4[m] >> 8);
			array5[m * 2 + 1] = (byte)(array4[m] & 0xFF);
		}
		if (((Control)ChipType).Text.Contains("TMS320F2800137"))
		{
			for (int n = 0; n <= 262143; n++)
			{
				num += array4[n];
			}
		}
		else if (((Control)ChipType).Text.Contains("TMS320F280025") || ((Control)ChipType).Text.Contains("TMS320F2800135"))
		{
			for (int num10 = 0; num10 <= 65535; num10++)
			{
				num += array3[num10];
			}
		}
		else if (((Control)ChipType).Text.Contains("28034"))
		{
			for (int num11 = 0; num11 <= 65535; num11++)
			{
				if (num11 < 32768)
				{
					num += array2[num11];
				}
				if (num11 >= 32768)
				{
					num += array[num11];
				}
			}
		}
		else
		{
			for (int num12 = 0; num12 < 32768; num12++)
			{
				num += array2[num12];
			}
		}
		return (ushort)num;
	}

	private void BurnSTM32Hex()
	{
		watch.Reset();
		watch.Start();
		string startFileName = "c:\\stm32_baseV45\\DSLite.exe";
		string startFileArg = " -c SWD HOTPLUG freq=1800 -me -p " + Stm32FileHex[0].ToString() + " -v";
		RealAction(startFileName, startFileArg);
		STM32FileCheckSumFlag = false;
		Stm32BurnIndex = 1;
		if (Settings.Default.LanguageType == 0)
		{
			((TextBoxBase)textBox1).AppendText("正在准备烧录，请耐心等待十几秒\r\n");
			((TextBoxBase)textBox1).AppendText("烧录过程中，请勿动烧录线或断电\r\n");
		}
		else
		{
			((TextBoxBase)textBox1).AppendText("Preparing to burn. Please be patient\r\n");
			((TextBoxBase)textBox1).AppendText("Do not move the burn wire or power off during burning process\r\n");
		}
		progressBar1.Value = 30;
		ProgressValue = 30;
	}

	private void BurnBAT32Out(string mcuname)
	{
		if (mcuname == "BAT32G137GH32FP" && StrburntoosName == "JLINK")
		{
			watch.Reset();
			watch.Start();
			Burn_Jlink("BAT32G137GH32FP");
			return;
		}
		if (mcuname == "BAT32G133")
		{
			RealAction("C:\\Ccs_base_test\\zwburn\\3.bat", null);
		}
		else if (mcuname.Contains("BAT32G135"))
		{
			if (StrburntoosName == "JLINK")
			{
				watch.Reset();
				watch.Start();
				Burn_Jlink("BAT32G135");
				return;
			}
			RealAction("C:\\Ccs_base_test\\zwburn\\1.bat", null);
		}
		else if (mcuname == "BAT32G137")
		{
			RealAction("C:\\Ccs_base_test\\zwburn\\2.bat", null);
		}
		else if (mcuname == "BAT32G139")
		{
			RealAction("C:\\Ccs_base_test\\zwburn\\4.bat", null);
		}
		if (Settings.Default.LanguageType == 0)
		{
			((TextBoxBase)textBox1).AppendText("正在准备烧录，请耐心等待几秒\r\n");
			((TextBoxBase)textBox1).AppendText("烧录过程中，请勿动烧录线或断电\r\n");
		}
		else
		{
			((TextBoxBase)textBox1).AppendText("Preparing to burn. Please be patient\r\n");
			((TextBoxBase)textBox1).AppendText("Do not move the burn wire or power off during burning process\r\n");
		}
		progressBar1.Value = 30;
		ProgressValue = 30;
	}

	private void BurnFuBin()
	{
		Environment.CurrentDirectory = "C:\\Ccs_base_test\\fuburn";
		if (((Control)ChipType).Text.Contains("WM48PIN1"))
		{
			RealAction("C:\\Ccs_base_test\\fuburn\\burnF2.bat", null);
		}
		else if (((Control)ChipType).Text.Contains("WM48PIN2"))
		{
			RealAction("C:\\Ccs_base_test\\fuburn\\burnF4.bat", null);
		}
		else if (((Control)ChipType).Text.Contains("FU7512P"))
		{
			RealAction("C:\\Ccs_base_test\\fuburn\\FU75\\burnF0.bat", null);
		}
		else if (((Control)ChipType).Text.Contains("FU6562T"))
		{
			KillFu6562WriterProcesses();
			RealAction("C:\\Ccs_base_test\\fuburn\\burnF6.bat", null);
		}
		else
		{
			RealAction("C:\\Ccs_base_test\\fuburn\\burn.bat", null);
		}
		if (Settings.Default.LanguageType == 0)
		{
			((TextBoxBase)textBox1).AppendText("正在准备烧录，请耐心等待几秒\r\n");
			((TextBoxBase)textBox1).AppendText("烧录过程中，请勿动烧录线或断电\r\n");
		}
		else
		{
			((TextBoxBase)textBox1).AppendText("Preparing to burn. Please be patient\r\n");
			((TextBoxBase)textBox1).AppendText("Do not move the burn wire or power off during burning process\r\n");
		}
		progressBar1.Value = 50;
		ProgressValue = 50;
	}

	private void KillFu6562WriterProcesses()
	{
		string[] array = new string[2] { "FU68xxKeilWriter", "FTMcuForgeWriter" };
		bool flag = false;
		string[] array2 = array;
		foreach (string processName in array2)
		{
			Process[] processesByName = Process.GetProcessesByName(processName);
			foreach (Process process in processesByName)
			{
				try
				{
					process.Kill();
					process.WaitForExit(5000);
				}
				catch
				{
				}
			}
		}
		string[] array3 = array;
		foreach (string processName2 in array3)
		{
			if (Process.GetProcessesByName(processName2).Length != 0)
			{
				flag = true;
			}
		}
		if (!flag)
		{
			return;
		}
		string text = Environment.GetEnvironmentVariable("ComSpec");
		if (text == null || text.Length == 0)
		{
			text = "cmd.exe";
		}
		try
		{
			ProcessStartInfo processStartInfo = new ProcessStartInfo(text, "/c taskkill /f /im FU68xxKeilWriter.exe >nul 2>&1 & taskkill /f /im FTMcuForgeWriter.exe >nul 2>&1");
			processStartInfo.UseShellExecute = true;
			processStartInfo.Verb = "runas";
			processStartInfo.WindowStyle = ProcessWindowStyle.Hidden;
			Process.Start(processStartInfo)?.WaitForExit(10000);
		}
		catch
		{
		}
	}

	private void ReadFu6562Crc()
	{
		//IL_0242: Unknown result type (might be due to invalid IL or missing references)
		//IL_0396: Unknown result type (might be due to invalid IL or missing references)
		//IL_004c: Unknown result type (might be due to invalid IL or missing references)
		//IL_032c: Unknown result type (might be due to invalid IL or missing references)
		//IL_00c9: Unknown result type (might be due to invalid IL or missing references)
		//IL_03ea: Unknown result type (might be due to invalid IL or missing references)
		//IL_03f4: Expected Obj, but got Unknown
		string text = "C:\\Ccs_base_test\\fuburn\\FU68xxKeilWriter.exe";
		if (!File.Exists(text))
		{
			((TextBoxBase)textBox1).AppendText("未找到烧录工具: " + text + "\r\n");
			MessageBox.Show("未找到烧录工具: " + text + "\r\nFU68xxKeilWriter.exe not found", BurnFailText, (MessageBoxButtons)0, (MessageBoxIcon)16);
			progressBar1.Value = 0;
			ProgressValue = 0;
			return;
		}
		if (!FindDevices("find USB\\VID_1B3F&PID_8000", "USB "))
		{
			string text2 = ((Settings.Default.LanguageType == 0) ? "未检测到FU烧录器，请连接烧录器后再读取" : "FU burner not detected. Please connect the burner and try again");
			((TextBoxBase)textBox1).AppendText(text2 + "\r\n");
			MessageBox.Show(text2, BurnFailText, (MessageBoxButtons)0, (MessageBoxIcon)16);
			progressBar1.Value = 0;
			ProgressValue = 0;
			return;
		}
		Fu6562IsReadAction = true;
		string text3 = (Environment.CurrentDirectory = "C:\\Ccs_base_test\\fuburn");
		KillFu6562WriterProcesses();
		string text5 = Path.Combine(text3, "fu6562_read_crc.bat");
		try
		{
			using (RegistryKey registryKey = Registry.CurrentUser.OpenSubKey("Software\\MesBurn", writable: true))
			{
				if (registryKey == null)
				{
					Registry.CurrentUser.CreateSubKey("Software\\MesBurn");
				}
				else
				{
					registryKey.DeleteValue("Fu6562Crc", throwOnMissingValue: false);
				}
			}
			using StreamWriter streamWriter = new StreamWriter(text5, append: false, Encoding.Default);
			streamWriter.WriteLine("@echo off");
			streamWriter.WriteLine("cd /d \"" + text3 + "\"");
			string text6 = Path.Combine(text3, "test.bin");
			streamWriter.WriteLine("\"" + text + "\" -q -F6 -open\"" + text6 + "\" -act2 -auto -exit -ReadCrc");
			streamWriter.WriteLine("reg add \"HKCU\\Software\\MesBurn\" /v Fu6562Crc /t REG_SZ /d %ERRORLEVEL% /f >nul 2>&1");
		}
		catch (Exception ex)
		{
			Fu6562IsReadAction = false;
			((TextBoxBase)textBox1).AppendText("读取工具脚本创建失败: " + ex.Message + "\r\n");
			MessageBox.Show("读取工具脚本创建失败: " + ex.Message + "\r\nCreate read script failed", BurnFailText, (MessageBoxButtons)0, (MessageBoxIcon)16);
			progressBar1.Value = 0;
			ProgressValue = 0;
			return;
		}
		ProcessStartInfo processStartInfo = new ProcessStartInfo(Path.Combine(new string[1] { Environment.GetEnvironmentVariable("ComSpec") }), "/c \"" + text5 + "\"");
		processStartInfo.WorkingDirectory = text3;
		processStartInfo.UseShellExecute = true;
		processStartInfo.Verb = "runas";
		processStartInfo.WindowStyle = ProcessWindowStyle.Hidden;
		try
		{
			Process.Start(processStartInfo);
		}
		catch (Win32Exception ex2)
		{
			Fu6562IsReadAction = false;
			string text7 = ((ex2.NativeErrorCode != 1223) ? ("无法以管理员权限启动烧录工具，请关闭软件后以管理员身份运行\r\n" + ex2.Message) : "已取消管理员权限请求，读取操作已中止");
			((TextBoxBase)textBox1).AppendText(text7 + "\r\n");
			MessageBox.Show(text7 + "\r\nCannot start the burn tool as administrator", BurnFailText, (MessageBoxButtons)0, (MessageBoxIcon)16);
			progressBar1.Value = 0;
			ProgressValue = 0;
			return;
		}
		catch (Exception ex3)
		{
			Fu6562IsReadAction = false;
			((TextBoxBase)textBox1).AppendText("启动烧录工具失败: " + ex3.Message + "\r\n");
			MessageBox.Show("启动烧录工具失败: " + ex3.Message + "\r\nStart burn tool failed", BurnFailText, (MessageBoxButtons)0, (MessageBoxIcon)16);
			progressBar1.Value = 0;
			ProgressValue = 0;
			return;
		}
		Fu6562ReadStartTime = DateTime.Now;
		if (Fu6562ReadTimer != null)
		{
			Fu6562ReadTimer.Stop();
			((Component)(object)Fu6562ReadTimer).Dispose();
		}
		Fu6562ReadTimer = new Timer();
		Fu6562ReadTimer.Interval = 500;
		Fu6562ReadTimer.Tick += Fu6562ReadTimer_Tick;
		Fu6562ReadTimer.Start();
		if (Settings.Default.LanguageType == 0)
		{
			((TextBoxBase)textBox1).AppendText("正在读取芯片校验码，请耐心等待几秒\r\n");
			((TextBoxBase)textBox1).AppendText("如有管理员授权弹窗，请点击“是”\r\n");
			((TextBoxBase)textBox1).AppendText("读取过程中，请勿动烧录线或断电\r\n");
		}
		else
		{
			((TextBoxBase)textBox1).AppendText("Reading chip check code. Please be patient\r\n");
			((TextBoxBase)textBox1).AppendText("If the administrator prompt appears, click Yes\r\n");
			((TextBoxBase)textBox1).AppendText("Do not move the burn wire or power off during reading process\r\n");
		}
		progressBar1.Value = 50;
		ProgressValue = 50;
	}

	private void Fu6562ReadTimer_Tick(object sender, EventArgs e)
	{
		//IL_0192: Unknown result type (might be due to invalid IL or missing references)
		//IL_0115: Unknown result type (might be due to invalid IL or missing references)
		object obj = null;
		try
		{
			using RegistryKey registryKey = Registry.CurrentUser.OpenSubKey("Software\\MesBurn");
			if (registryKey != null)
			{
				obj = registryKey.GetValue("Fu6562Crc");
			}
		}
		catch
		{
		}
		string text = obj?.ToString().Trim();
		if (text != null && text.Length == 0)
		{
			text = null;
		}
		bool flag = Settings.Default.LanguageType == 0;
		if (text == null)
		{
			if (!((DateTime.Now - Fu6562ReadStartTime).TotalSeconds < 90.0))
			{
				StopFu6562ReadTimer();
				Fu6562IsReadAction = false;
				progressBar1.Value = 0;
				ProgressValue = 0;
				string text2 = (flag ? "读取超时，未获取到校验码。请在管理员授权弹窗中点击“是”，并检查烧录器与芯片连接后重试" : "Read timeout. Confirm the administrator prompt, check the burner and chip connection and retry");
				((TextBoxBase)textBox1).AppendText(text2 + "\r\n");
				MessageBox.Show(text2, BurnFailText, (MessageBoxButtons)0, (MessageBoxIcon)16);
			}
			return;
		}
		StopFu6562ReadTimer();
		Fu6562IsReadAction = false;
		int result = -1;
		int.TryParse(text, out result);
		if (result < 0)
		{
			progressBar1.Value = 0;
			ProgressValue = 0;
			((TextBoxBase)textBox1).AppendText("未获取到有效校验码: " + text + "\r\n");
			MessageBox.Show((flag ? "未获取到有效校验码: " : "Invalid check code: ") + text, BurnFailText, (MessageBoxButtons)0, (MessageBoxIcon)16);
		}
		else
		{
			Fu6562ShowReadResult(result);
		}
	}

	private void StopFu6562ReadTimer()
	{
		if (Fu6562ReadTimer != null)
		{
			Fu6562ReadTimer.Stop();
			((Component)(object)Fu6562ReadTimer).Dispose();
			Fu6562ReadTimer = null;
		}
	}

	private void Fu6562ShowReadResult(int code)
	{
		//IL_029b: Unknown result type (might be due to invalid IL or missing references)
		//IL_023f: Unknown result type (might be due to invalid IL or missing references)
		//IL_0139: Unknown result type (might be due to invalid IL or missing references)
		//IL_01df: Unknown result type (might be due to invalid IL or missing references)
		progressBar1.Value = 100;
		ProgressValue = 100;
		watch.Stop();
		bool flag = Settings.Default.LanguageType == 0;
		string text = null;
		if (code >= 0 && code <= 65535)
		{
			uint num = (uint)code;
			ushort num2 = CheckSumFU;
			bool flag2 = LoadFilePath != null;
			if (!flag2 && File.Exists("C:\\Ccs_base_test\\fuburn\\test.bin"))
			{
				num2 = Fu_ComputeBinChecksum("C:\\Ccs_base_test\\fuburn\\test.bin", ((Control)ChipType).Text);
				flag2 = true;
			}
			if (flag2 && num2 != (ushort)num)
			{
				text = (flag ? ("校验失败!!! 芯片校验码:0x" + num.ToString("X4") + " 文件校验码:0x" + num2.ToString("X4")) : ("Check failed!!! Chip CRC:0x" + num.ToString("X4") + " File CRC:0x" + num2.ToString("X4")));
				((TextBoxBase)textBox1).AppendText(text + "\r\n");
				MessageBox.Show(((Control)ChipType).Text + "\r\n" + text, "Fail", (MessageBoxButtons)0, (MessageBoxIcon)16);
				progressBar1.Value = 0;
				ProgressValue = 0;
			}
			else
			{
				text = (flag ? ("读取成功 芯片校验码:0x" + num.ToString("X4") + (flag2 ? "，与文件校验码一致" : "")) : ("Read success. Chip check code:0x" + num.ToString("X4") + (flag2 ? ", matches the file" : "")));
				((TextBoxBase)textBox1).AppendText(text + "\r\n");
				MessageBox.Show(((Control)ChipType).Text + "\r\n" + text, "Success", (MessageBoxButtons)0, (MessageBoxIcon)64);
			}
		}
		else if (code == 16711680)
		{
			text = (flag ? "读取成功 PASS" : "Read success PASS");
			((TextBoxBase)textBox1).AppendText(text + "\r\n");
			MessageBox.Show(((Control)ChipType).Text + "\r\n" + text, "Success", (MessageBoxButtons)0, (MessageBoxIcon)64);
		}
		else
		{
			text = (flag ? "读取失败!!! " : "Read failure!!! ") + Fu6562ErrorText(code, flag);
			((TextBoxBase)textBox1).AppendText(text + "\r\n");
			MessageBox.Show(((Control)ChipType).Text + "\r\n" + text, BurnFailText, (MessageBoxButtons)0, (MessageBoxIcon)16);
			progressBar1.Value = 0;
			ProgressValue = 0;
		}
	}

	private static string Fu6562ErrorText(int code, bool zh)
	{
		return code switch
		{
			16711780 => zh ? "工具已关闭" : "App close", 
			16711681 => zh ? "参数1非法" : "Parameter 1 is illegal", 
			16711682 => zh ? "Bin文件不存在" : "Bin file does not exist", 
			16711683 => zh ? "Bin文件与芯片类型不匹配" : "Bin file does not match chip type", 
			16711684 => zh ? "参数3非法" : "Parameter 3 is illegal", 
			16711685 => zh ? "未找到烧录器" : "No device", 
			16711686 => zh ? "执行步骤1失败" : "Execute step 1 fail", 
			16711687 => zh ? "执行步骤2失败" : "Execute step 2 fail", 
			16711688 => zh ? "执行步骤3失败" : "Execute step 3 fail", 
			16711689 => zh ? "执行步骤4失败" : "Execute step 4 fail", 
			16711690 => zh ? "执行步骤5失败" : "Execute step 5 fail", 
			_ => (zh ? "退出码 " : "exit code ") + code, 
		};
	}

	private bool EnsureFs9236Tool()
	{
		string path = Path.Combine("C:\\Ccs_base_test\\FS9236AS", "FS9236AS_Sensorless_Debugger.exe");
		if (File.Exists(path))
		{
			return true;
		}
		string[] array = new string[2]
		{
			Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "Exe\\FS9236AS"),
			Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "FS9236AS")
		};
		for (int i = 0; i < array.Length; i++)
		{
			if (File.Exists(Path.Combine(array[i], "FS9236AS_Sensorless_Debugger.exe")))
			{
				try
				{
					CopyFs9236Directory(array[i], "C:\\Ccs_base_test\\FS9236AS");
				}
				catch
				{
				}
				if (File.Exists(path))
				{
					return true;
				}
			}
		}
		return false;
	}

	private static void CopyFs9236Directory(string src, string dst)
	{
		Directory.CreateDirectory(dst);
		string[] files = Directory.GetFiles(src);
		foreach (string text in files)
		{
			File.Copy(text, Path.Combine(dst, Path.GetFileName(text)), overwrite: true);
		}
		string[] directories = Directory.GetDirectories(src);
		foreach (string text2 in directories)
		{
			CopyFs9236Directory(text2, Path.Combine(dst, Path.GetFileName(text2)));
		}
	}

	private string PrepareFs9236BinFile()
	{
		//IL_012f: Unknown result type (might be due to invalid IL or missing references)
		//IL_00ac: Unknown result type (might be due to invalid IL or missing references)
		string text = "C:\\Ccs_base_test\\fuburn\\test.bin";
		string text2 = Path.Combine("C:\\Ccs_base_test\\FS9236AS", "UserConfigFile");
		string text3 = Path.Combine(text2, "FWCode.bin");
		try
		{
			if (!File.Exists(text) && LoadFilePath != null && File.Exists(LoadFilePath[0]) && LoadFilePath[0].ToLower().EndsWith(".bin"))
			{
				File.Copy(LoadFilePath[0], text, overwrite: true);
			}
			if (!File.Exists(text))
			{
				((TextBoxBase)textBox1).AppendText("未找到烧录文件: " + text + "\r\n");
				MessageBox.Show("未找到烧录文件，请加载烧录文件后再试\r\nThe burning file is not loaded, please try again after loading", "No Find", (MessageBoxButtons)0, (MessageBoxIcon)64);
				progressBar1.Value = 0;
				ProgressValue = 0;
				return null;
			}
			Directory.CreateDirectory(text2);
			File.Copy(text, text3, overwrite: true);
			if (File.Exists("C:\\Ccs_base_test\\FS9236AS\\log\\cmdresult.txt"))
			{
				File.Delete("C:\\Ccs_base_test\\FS9236AS\\log\\cmdresult.txt");
			}
			return text3;
		}
		catch (Exception ex)
		{
			((TextBoxBase)textBox1).AppendText(ex.Message + "\r\n");
			MessageBox.Show(ex.Message, "Error", (MessageBoxButtons)0, (MessageBoxIcon)16);
			progressBar1.Value = 0;
			ProgressValue = 0;
			return null;
		}
	}

	private void BurnFs9236Bin()
	{
		//IL_0047: Unknown result type (might be due to invalid IL or missing references)
		if (!EnsureFs9236Tool())
		{
			((TextBoxBase)textBox1).AppendText("未找到 FS9236AS 烧录工具: " + Path.Combine("C:\\Ccs_base_test\\FS9236AS", "FS9236AS_Sensorless_Debugger.exe") + "\r\n");
			MessageBox.Show("未找到 FS9236AS 烧录工具，请把工具目录部署到 C:\\Ccs_base_test\\FS9236AS\r\nFS9236AS burning tool not found, please deploy it to C:\\Ccs_base_test\\FS9236AS", BurnFailText, (MessageBoxButtons)0, (MessageBoxIcon)16);
			progressBar1.Value = 0;
			ProgressValue = 0;
		}
		else if (PrepareFs9236BinFile() != null)
		{
			Fs9236IsReadAction = false;
			Environment.CurrentDirectory = "C:\\Ccs_base_test\\FS9236AS";
			RealAction(Path.Combine("C:\\Ccs_base_test\\FS9236AS", "FS9236AS_Sensorless_Debugger.exe"), "-write \"UserConfigFile\\FWCode.bin\"");
			if (Settings.Default.LanguageType == 0)
			{
				((TextBoxBase)textBox1).AppendText("正在准备烧录，请耐心等待几秒\r\n");
				((TextBoxBase)textBox1).AppendText("烧录过程中，请勿动烧录线或断电\r\n");
			}
			else
			{
				((TextBoxBase)textBox1).AppendText("Preparing to burn. Please be patient\r\n");
				((TextBoxBase)textBox1).AppendText("Do not move the burn wire or power off during burning process\r\n");
			}
			progressBar1.Value = 50;
			ProgressValue = 50;
		}
	}

	private void ReadFs9236Bin()
	{
		//IL_0046: Unknown result type (might be due to invalid IL or missing references)
		if (!EnsureFs9236Tool())
		{
			((TextBoxBase)textBox1).AppendText("未找到 FS9236AS 烧录工具: " + Path.Combine("C:\\Ccs_base_test\\FS9236AS", "FS9236AS_Sensorless_Debugger.exe") + "\r\n");
			MessageBox.Show("未找到 FS9236AS 烧录工具，请把工具目录部署到 C:\\Ccs_base_test\\FS9236AS\r\nFS9236AS burning tool not found, please deploy it to C:\\Ccs_base_test\\FS9236AS", "Fail", (MessageBoxButtons)0, (MessageBoxIcon)16);
			progressBar1.Value = 0;
			ProgressValue = 0;
		}
		else if (PrepareFs9236BinFile() != null)
		{
			Fs9236IsReadAction = true;
			Environment.CurrentDirectory = "C:\\Ccs_base_test\\FS9236AS";
			RealAction(Path.Combine("C:\\Ccs_base_test\\FS9236AS", "FS9236AS_Sensorless_Debugger.exe"), "-verify \"UserConfigFile\\FWCode.bin\"");
			progressBar1.Value = 50;
			ProgressValue = 50;
		}
	}

	private static uint Fs9236ParseCrc(string text)
	{
		string text2 = text.ToUpper();
		int num = text2.IndexOf("0X");
		if (num < 0)
		{
			return 0u;
		}
		uint result = 0u;
		uint.TryParse(text2.Substring(num + 2).Trim(), NumberStyles.HexNumber, CultureInfo.InvariantCulture, out result);
		return result;
	}

	private void Fs9236ShowResult()
	{
		//IL_03f3: Unknown result type (might be due to invalid IL or missing references)
		//IL_02fe: Unknown result type (might be due to invalid IL or missing references)
		uint num = 0u;
		uint num2 = 0u;
		bool flag = false;
		string text = "";
		try
		{
			if (File.Exists("C:\\Ccs_base_test\\FS9236AS\\log\\cmdresult.txt"))
			{
				string[] array = File.ReadAllLines("C:\\Ccs_base_test\\FS9236AS\\log\\cmdresult.txt");
				for (int i = 0; i < array.Length; i++)
				{
					text = text + array[i] + "\r\n";
					if (array[i].Contains("Input File CRC") && array[i].Contains("Chip CRC"))
					{
						string[] array2 = array[i].Split(new char[1] { ',' });
						if (array2.Length >= 2)
						{
							num = Fs9236ParseCrc(array2[0]);
							num2 = Fs9236ParseCrc(array2[1]);
							flag = true;
						}
					}
				}
			}
		}
		catch
		{
		}
		if (text.Length > 0)
		{
			((TextBoxBase)textBox1).AppendText(text);
		}
		else
		{
			((TextBoxBase)textBox1).AppendText("未生成 FS9236AS 运行日志: C:\\Ccs_base_test\\FS9236AS\\log\\cmdresult.txt\r\n");
		}
		progressBar1.Value = 100;
		ProgressValue = 100;
		watch.Stop();
		if (!Fs9236IsReadAction)
		{
			if (Settings.Default.LanguageType == 0)
			{
				((TextBoxBase)textBox1).AppendText("烧录耗时：" + (double)(watch.ElapsedMilliseconds / 1000) + "(秒)\r\n");
			}
			else
			{
				((TextBoxBase)textBox1).AppendText("Burning time：" + (double)(watch.ElapsedMilliseconds / 1000) + "(S)\r\n");
			}
		}
		bool flag2 = flag && num == num2 && text.Contains("PASS");
		string text2 = null;
		if (flag2)
		{
			if (!Fs9236IsReadAction)
			{
				BurnOkFlag = true;
			}
			if (Fs9236IsReadAction)
			{
				text2 = ((Settings.Default.LanguageType == 0) ? ("读取成功 " + CheckSumText + ":0x" + num2.ToString("X4")) : ("Read success " + CheckSumText + ":0x" + num2.ToString("X4")));
			}
			else
			{
				text2 = ((Settings.Default.LanguageType == 0) ? (BurnSuccessText + " " + CheckSumText + ":0x" + num2.ToString("X4")) : ("Burning completed, check code:0x" + num2.ToString("X4")));
			}
			((TextBoxBase)textBox1).AppendText(text2 + "\r\n");
			MessageBox.Show(((Control)ChipType).Text + "\r\n" + text2, "Success", (MessageBoxButtons)0, (MessageBoxIcon)64);
		}
		else
		{
			text2 = ((Settings.Default.LanguageType == 0) ? ((Fs9236IsReadAction ? "校验码不一致!!! " : "烧录失败!!! ") + "文件校验码:0x" + num.ToString("X4") + " 芯片校验码:0x" + num2.ToString("X4")) : ((Fs9236IsReadAction ? "Check code mismatch!!! " : "Burning failure!!! ") + "File CRC:0x" + num.ToString("X4") + " Chip CRC:0x" + num2.ToString("X4")));
			((TextBoxBase)textBox1).AppendText(text2 + "\r\n");
			MessageBox.Show(((Control)ChipType).Text + "\r\n" + text2, BurnFailText, (MessageBoxButtons)0, (MessageBoxIcon)16);
			progressBar1.Value = 0;
			ProgressValue = 0;
		}
	}

	private void ProgressLabel_Click(object sender, EventArgs e)
	{
		if (!((Control)Remote_Protec).Enabled && (((Control)ChipType).Text.Contains("STM8") || ((Control)ChipType).Text.Contains("TMS")))
		{
			Password password = new Password();
			((Control)password).Show();
		}
	}

	private void BurnDspHex()
	{
		//IL_0baa: Unknown result type (might be due to invalid IL or missing references)
		//IL_0b8d: Unknown result type (might be due to invalid IL or missing references)
		//IL_0657: Unknown result type (might be due to invalid IL or missing references)
		string startFileName = "c:\\Ccs_base_test\\DebugServer\\bin\\DSLite.exe";
		string text = "C:\\Ccs_base_test\\" + ((Control)ChipType).Text + ".ccxml";
		string text2 = "c:\\Ccs_base_test\\generate.bin";
		if (!((Control)ChipType).Text.Contains("HXS") && !((Control)ChipType).Text.Contains("EDC") && !((Control)ChipType).Text.Contains("EDD"))
		{
			Process process = new Process();
			process.StartInfo.FileName = "c:\\Ccs_base_test\\xds110reset.exe";
			process.StartInfo.Arguments = "--action toggle --delay 250";
			process.StartInfo.WindowStyle = ProcessWindowStyle.Hidden;
			process.Start();
			process.WaitForExit();
			process.Close();
		}
		CanWriteFlag = false;
		CheckSumDisFlag = false;
		if (((Control)ChipType).Text.Contains("TMS320F2800135"))
		{
			startFileName = "c:\\Ccs_base_test\\ccs_base\\DebugServer\\bin\\DSLite.exe";
			if (StrburntoosName == "XDS110")
			{
				Error4pinFlag = -2;
				text = "C:\\Ccs_base_test\\f2800135.ccxml";
			}
			else
			{
				text = "C:\\Ccs_base_test\\" + ((Control)ChipType).Text + ".ccxml";
			}
		}
		if (((Control)ChipType).Text.Contains("TMS320F2800137"))
		{
			startFileName = "c:\\Ccs_base_test\\ccs_base\\DebugServer\\bin\\DSLite.exe";
			if (StrburntoosName == "XDS110")
			{
				Error4pinFlag = -3;
				text = "C:\\Ccs_base_test\\f2800137.ccxml";
			}
			else
			{
				text = "C:\\Ccs_base_test\\" + ((Control)ChipType).Text + ".ccxml";
			}
		}
		if (StrburntoosName == "XDS110")
		{
			if (((Control)ChipType).Text.Contains("TMS320F28023"))
			{
				text = "C:\\Ccs_base_test\\f28023.ccxml";
			}
			else if (((Control)ChipType).Text.Contains("TMS320F28034"))
			{
				text = "C:\\Ccs_base_test\\f28034.ccxml";
			}
			else if (((Control)ChipType).Text.Contains("TMS320F280025"))
			{
				text = "C:\\Ccs_base_test\\f280025.ccxml";
				Error4pinFlag = -1;
			}
		}
		StreamWriter streamWriter = new StreamWriter(text2);
		if (((Control)ChipType).Text.Contains("TMS320F280025") || ((Control)ChipType).Text.Contains("TMS320F2800135") || ((Control)ChipType).Text.Contains("TMS320F2800137"))
		{
			if (StrburntoosName == "XDS110")
			{
				SetFile = "{\"Texas Instruments XDS110 USB Debug Probe/C28xx_CPU1\":{}}";
			}
			else if (StrburntoosName == "XDS100v3")
			{
				SetFile = "{\"Texas Instruments XDS100v3 USB Debug Probe/C28xx_CPU1\":{}}";
			}
			else if (StrburntoosName == "DSP")
			{
				SetFile = "{\"Texas Instruments XDS100v2 USB Debug Probe/C28xx_CPU1\":{}}";
			}
		}
		else if (StrburntoosName == "XDS110")
		{
			SetFile = "{\"Texas Instruments XDS110 USB Debug Probe/C28xx\":{\"FlashKey7\":\"" + key7 + "\",\"FlashKey6\":\"" + key6 + "\",\"FlashKey5\":\"" + key5 + "\",\"FlashKey4\":\"" + key4 + "\"}}";
		}
		else if (StrburntoosName == "XDS100v3")
		{
			SetFile = "{\"Texas Instruments XDS100v3 USB Debug Probe/C28xx\":{\"FlashKey7\":\"" + key7 + "\",\"FlashKey6\":\"" + key6 + "\",\"FlashKey5\":\"" + key5 + "\",\"FlashKey4\":\"" + key4 + "\"}}";
		}
		else if (StrburntoosName == "DSP")
		{
			SetFile = "{\"Texas Instruments XDS100v2 USB Debug Probe/C28xx\":{\"FlashKey7\":\"" + key7 + "\",\"FlashKey6\":\"" + key6 + "\",\"FlashKey5\":\"" + key5 + "\",\"FlashKey4\":\"" + key4 + "\"}}";
		}
		streamWriter.WriteLine(SetFile);
		streamWriter.Close();
		watch.Reset();
		watch.Start();
		Console.WriteLine("开始DSP代码执行时间：{0}(毫秒)", watch.ElapsedMilliseconds);
		if (((Control)ChipType).Text.Contains("HXS") || ((Control)ChipType).Text.Contains("EDC") || ((Control)ChipType).Text.Contains("EDD"))
		{
			Process process2 = new Process();
			process2.StartInfo.FileName = "taskkill.exe";
			process2.StartInfo.Arguments = "/f /t /im openocd.exe";
			process2.StartInfo.WindowStyle = ProcessWindowStyle.Hidden;
			process2.Start();
			process2.WaitForExit();
			process2.Close();
			Thread.Sleep(800);
			if (((Control)ChipType).Text.Contains("280025"))
			{
				string text3 = "C:\\\\\\Ccs_base_test\\\\\\test.bin";
				string text4 = "C:\\\\\\Ccs_base_test\\\\\\openocd\\\\\\bin\\\\\\read_chip.bin";
				string text5 = "C:\\\\\\Ccs_base_test\\\\\\openocd\\bin\\\\\\openocd.exe ";
				string text6 = "-f \"C:\\\\\\Ccs_base_test\\\\\\openocd\\\\\\bin\\\\\\haawkingC.log\" ";
				string text7 = "-u \"ffffffff.47ffffff.ffffffff.ffffffff.ffffffff.e3ffffff.ffffffff.ffffffff\" ";
				if (((Control)ChipType).Text.Contains("EDD") || true)
				{
					text6 = ((!(StrburntoosName == "XDS110")) ? "-f \"C:\\\\\\Ccs_base_test\\\\\\openocd\\\\\\bin\\\\\\haawkingEDD_DAP.log\" " : "-f \"C:\\\\\\Ccs_base_test\\\\\\openocd\\\\\\bin\\\\\\haawkingEDD_XDS.log\" ");
				}
				string text8 = null;
				if (((Control)ChipType).Text.Contains("EDC"))
				{
					text8 = "hxs320f280025c_edc";
				}
				else
				{
					text8 = ((!((Control)ChipType).Text.Contains("EDD")) ? "hxs320f2800137c_ede" : "hxs320f280025c_edd");
				}
				if (text8 == null)
				{
					MessageBox.Show("型号错误");
					return;
				}
				string text9 = "-c \"reset init\" ";
				string text10 = "-c \"" + text8 + " unlock 0\" ";
				string text11 = "-c \"" + text8 + " mass_erase 1\" ";
				string text12 = "-c \"" + text8 + " write 0 " + text3 + " ihex\" ";
				string text13 = "-c \"" + text8 + " cumulative_sum 0 0x600000 0x40000\" -c \" halt\" -c \" reg pc 0x600000\" -c \" poll off\" -c \"  riscv dmi_write 0x10 0x50000001\" -c \" exit\" ";
				if (HexLoadFlag && LoadFilePath[0].ToUpper() != "C:\\Ccs_base_test\\test.bin".ToUpper())
				{
					if (File.Exists("C:\\Ccs_base_test\\test.bin"))
					{
						File.Delete("C:\\Ccs_base_test\\test.bin");
					}
					File.Copy(LoadFilePath[0], "C:\\Ccs_base_test\\test.bin", overwrite: true);
				}
				streamWriter = new StreamWriter("c:\\Ccs_base_test\\2.bat");
				SetFile = text5 + text6 + text7 + text9 + text10 + text11 + text12 + text13;
				streamWriter.WriteLine(SetFile);
				streamWriter.Close();
				RealAction("c:\\Ccs_base_test\\2.bat", null);
			}
			else if (((Control)ChipType).Text.Contains("28027"))
			{
				string text14 = "C:\\\\\\Ccs_base_test\\\\\\test.bin";
				string text15 = "C:\\\\\\Ccs_base_test\\\\\\openocd\\\\\\bin\\\\\\read_chip.bin";
				string text16 = "C:\\\\\\Ccs_base_test\\\\\\openocd\\\\\\bin\\\\\\openocd.exe ";
				string text17 = "-f \"C:\\\\\\Ccs_base_test\\\\\\openocd\\\\\\bin\\\\\\haawking027H.log\" ";
				if (StrburntoosName == "XDS110")
				{
					text17 = "-f \"C:\\\\\\Ccs_base_test\\\\\\openocd\\\\\\bin\\\\\\haawking.log\" ";
				}
				string text18 = "-c \"flash erase_address 0x7c0000 0x20000\" ";
				string text19 = "-c \"flash write_image " + text14 + "\" ";
				string text20 = "-c \"dump_image " + text15 + " 0x7C0000 0x20000\" -c reset -c exit";
				if (HexLoadFlag && LoadFilePath[0].ToUpper() != "C:\\Ccs_base_test\\test.bin".ToUpper())
				{
					if (File.Exists("C:\\Ccs_base_test\\test.bin"))
					{
						File.Delete("C:\\Ccs_base_test\\test.bin");
					}
					File.Copy(LoadFilePath[0], "C:\\Ccs_base_test\\test.bin", overwrite: true);
				}
				streamWriter = new StreamWriter("c:\\Ccs_base_test\\2.bat");
				SetFile = text16 + text17 + text18 + text19 + text20;
				streamWriter.WriteLine(SetFile);
				streamWriter.Close();
				RealAction("c:\\Ccs_base_test\\2.bat", null);
			}
			else if (((Control)ChipType).Text.Contains("2800137"))
			{
				string text21 = "C:\\\\\\Ccs_base_test\\\\\\test.bin";
				string text22 = "C:\\\\\\Ccs_base_test\\\\\\openocd\\\\\\bin\\\\\\read_chip.bin";
				string text23 = "C:\\\\\\Ccs_base_test\\\\\\openocd\\bin\\\\\\openocd.exe ";
				string text24 = "-f \"C:\\\\\\Ccs_base_test\\\\\\openocd\\\\\\bin\\\\\\hxs320f2800137_ede.cfg\" ";
				string text25 = "-u \"ffffffff.4D7FFFFF.ffffffff.ffffffff.ffffffff.1F7FFFFF.ffffffff.ffffffff\" ";
				if (StrburntoosName == "XDS110")
				{
					text24 = "-f \"C:\\\\\\Ccs_base_test\\\\\\openocd\\\\\\bin\\\\\\hxs320f2800137_ede_XDS.cfg\" ";
				}
				string text26 = "hxs320f2800137_ede";
				string text27 = "-c \"reset init\" ";
				string text28 = "-c \"" + text26 + " unlock 0\" ";
				string text29 = "-c \"" + text26 + " mass_erase 1\" ";
				string text30 = "-c \"" + text26 + " write 0 " + text21 + " ihex\" ";
				string text31 = "-c \"" + text26 + " cumulative_sum 0 0x600000 0x40000\" -c \" halt\" -c \" reg pc 0x600000\" -c \" poll off\" -c \"  riscv dmi_write 0x10 0x50000001\" -c \" exit\" ";
				if (HexLoadFlag && LoadFilePath[0].ToUpper() != "C:\\Ccs_base_test\\test.bin".ToUpper())
				{
					if (File.Exists("C:\\Ccs_base_test\\test.bin"))
					{
						File.Delete("C:\\Ccs_base_test\\test.bin");
					}
					File.Copy(LoadFilePath[0], "C:\\Ccs_base_test\\test.bin", overwrite: true);
				}
				streamWriter = new StreamWriter("c:\\Ccs_base_test\\2.bat");
				SetFile = text23 + text24 + text25 + text27 + text28 + text29 + text30 + text31;
				streamWriter.WriteLine(SetFile);
				streamWriter.Close();
				RealAction("c:\\Ccs_base_test\\2.bat", null);
			}
		}
		else if (WindowsIs64BitFlag)
		{
			RealAction(startFileName, "flash -c " + text + " -l " + text2 + " -e -v -f -u c:\\Ccs_base_test\\test.hex -a CalculateChecksum");
		}
		else
		{
			if (!Directory.Exists("C:\\ti\\uniflash_3.4\\Ccs_base_test\\scripting\\examples\\uniflash\\cmdLine"))
			{
				if (Settings.Default.LanguageType == 0)
				{
					MessageBox.Show("CCS UniFlash_V3.4  C盘默认路径不存在，请重新安装", "默认路径错误", (MessageBoxButtons)0, (MessageBoxIcon)16, (MessageBoxDefaultButton)0, (MessageBoxOptions)2097152);
				}
				else
				{
					MessageBox.Show("CCS UNIFLASH_V3.4 default path does not exist c disk, please reinstall", "Error in default path", (MessageBoxButtons)0, (MessageBoxIcon)16, (MessageBoxDefaultButton)0, (MessageBoxOptions)2097152);
				}
				return;
			}
			startFileName = "C:\\ti\\uniflash_3.4\\Ccs_base_test\\scripting\\examples\\uniflash\\cmdLine\\uniflash.bat";
			RealAction(startFileName, "-ccxml " + text + " -setOptions FlashKey7=" + key7 + " FlashKey6=" + key6 + " FlashKey5=" + key5 + " FlashKey4=" + key4 + " -program c:\\Ccs_base_test\\test.hex -operation \"CalculateChecksum\"");
		}
		if (Settings.Default.LanguageType == 0)
		{
			((TextBoxBase)textBox1).AppendText("正在准备烧录，请耐心等待\r\n");
			((TextBoxBase)textBox1).AppendText("烧录过程中，请勿动烧录线或断电\r\n");
		}
		else
		{
			((TextBoxBase)textBox1).AppendText("Preparing to burn. Please be patient\r\n");
			((TextBoxBase)textBox1).AppendText("Do not move the burn wire or power off during burning process\r\n");
		}
		progressBar1.Value = 15;
	}

	private void BurnChip_KeyDown(object sender, KeyEventArgs e)
	{
		//IL_0002: Unknown result type (might be due to invalid IL or missing references)
		//IL_0009: Invalid comparison between Unknown and I4
		if ((int)e.KeyCode == 13)
		{
			BurnChip_Click(sender, (EventArgs)(object)e);
		}
	}

	public byte[] LoadLKS(string hexFilePath)
	{
		Dictionary<ulong, byte> dictionary = new Dictionary<ulong, byte>();
		string[] array = File.ReadAllLines(hexFilePath, Encoding.ASCII);
		ulong num = 0uL;
		string[] array2 = array;
		foreach (string text in array2)
		{
			string text2 = text.Trim();
			if (string.IsNullOrEmpty(text2) || !text2.StartsWith(":"))
			{
				continue;
			}
			byte[] array3 = HexStringToBytes(text2.Substring(1));
			int num2 = array3[0];
			ushort num3 = (ushort)((array3[1] << 8) | array3[2]);
			switch (array3[3])
			{
			case 0:
			{
				ulong num4 = num + num3;
				for (int j = 0; j < num2; j++)
				{
					dictionary[num4 + (ulong)j] = array3[4 + j];
				}
				continue;
			}
			case 4:
				num = ((ulong)array3[4] << 24) | ((ulong)array3[5] << 16);
				continue;
			default:
				continue;
			case 1:
				break;
			}
			break;
		}
		if (dictionary.Count == 0)
		{
			throw new Exception("HEX文件内未解析到任何有效数据");
		}
		ulong num5 = ulong.MaxValue;
		foreach (ulong key in dictionary.Keys)
		{
			if (key < num5)
			{
				num5 = key;
			}
		}
		byte[] array4 = new byte[131072];
		for (int k = 0; k < array4.Length; k++)
		{
			array4[k] = byte.MaxValue;
		}
		foreach (KeyValuePair<ulong, byte> item in dictionary)
		{
			long num6 = (long)(item.Key - num5);
			if (num6 >= 0 && num6 < 131072)
			{
				array4[(int)num6] = item.Value;
			}
		}
		return array4;
	}

	private static byte[] HexStringToBytes(string hex)
	{
		byte[] array = new byte[hex.Length / 2];
		for (int i = 0; i < array.Length; i++)
		{
			array[i] = Convert.ToByte(hex.Substring(i * 2, 2), 16);
		}
		return array;
	}

	private ushort LoadHxs320(string[] a)
	{
		StreamReader streamReader = new StreamReader(a[0], Encoding.Default);
		ArrayList arrayList = new ArrayList();
		string text = "";
		while (text != null)
		{
			text = streamReader.ReadLine();
			if (text != null && !text.Equals(""))
			{
				arrayList.Add(text);
			}
		}
		ushort result = CheckSumHXS320(arrayList);
		streamReader.Close();
		return result;
	}

	private ushort LoadHexDsp(string[] a)
	{
		//IL_0094: Unknown result type (might be due to invalid IL or missing references)
		StreamReader streamReader = new StreamReader(a[0], Encoding.Default);
		ArrayList arrayList = new ArrayList();
		string text = "";
		while (text != null)
		{
			text = streamReader.ReadLine();
			if (text != null && !text.Equals(""))
			{
				arrayList.Add(text);
			}
		}
		ushort result = CheckSumDSP(arrayList);
		streamReader.Close();
		if (a[0].Contains("HXS320") || a[0].Contains("HXS"))
		{
			MessageBox.Show("注意，当前芯片型号为TI系列，但文件名中包含昊欣“HXS320/HXS”关键字，请注意甄别，如文件匹配则无需理会", "警告", (MessageBoxButtons)0, (MessageBoxIcon)48);
		}
		return result;
	}

	private void MecButton_Click(object sender, EventArgs e)
	{
		CommonData.ThreadRunExe("Mecmerge");
	}

	private void LoadHex(string[] a, string name)
	{
		//IL_01e7: Unknown result type (might be due to invalid IL or missing references)
		StreamReader streamReader = new StreamReader(a[0], Encoding.Default);
		bool flag = true;
		int num = 0;
		byte[] array = new byte[40];
		float num2 = 0f;
		bool flag2 = name.Contains("LKSBin");
		while (flag && !flag2)
		{
			string text = streamReader.ReadLine();
			if (text.Length > 0)
			{
				byte[] array2 = new byte[text.Length / 2];
				for (int i = 0; i < text.Length / 2; i++)
				{
					array2[i] = Convert.ToByte(text.Substring(i * 2 + 1, 2), 16);
				}
				if (array2[3] == 0)
				{
					num += array2[0];
				}
				else if (array2[3] == 1)
				{
					num2 = (float)Math.Round((double)num / 1024.0, 2);
					flag = false;
				}
			}
		}
		streamReader.Close();
		if (a[0].ToUpper() != "C:\\Ccs_base_test\\test.hex".ToUpper())
		{
			if (File.Exists("C:\\Ccs_base_test\\test.hex"))
			{
				File.Delete("C:\\Ccs_base_test\\test.hex");
			}
			File.Copy(a[0], "C:\\Ccs_base_test\\test.hex", overwrite: true);
		}
		if (((Control)ChipType).Text.Contains("STM8"))
		{
			float num3 = (float)Math.Round(num2 / Romsize * 100f, 2);
			if (num3 > 100f)
			{
				((TextBoxBase)textBox1).AppendText(LoadFileFailText + "\r\n");
				for (int j = 0; j < 30; j++)
				{
					((TextBoxBase)textBox1).AppendText("-.");
				}
				((TextBoxBase)textBox1).AppendText("\r\n");
				MessageBox.Show(CheckLoadMcuText);
				return;
			}
			stlink.GetIdFunc("PROGRAM MEMORY");
			if (stlink.LoadFileFunc("C:\\Ccs_base_test\\test.hex") == 1)
			{
				stlink.CheckSumFunc(ref FileSum, ref MemSum);
				((TextBoxBase)textBox1).AppendText(name + "\r\n");
				((TextBoxBase)textBox1).AppendText(CheckSumText + ":0x" + FileSum.ToString("X") + "\r\n");
				((TextBoxBase)textBox1).AppendText(FileSizeText + ":" + num2 + " Kbytes\r\n");
				((TextBoxBase)textBox1).AppendText(SpaceUseSizeText + ":" + num3 + "%\r\n");
				for (int k = 0; k < 30; k++)
				{
					((TextBoxBase)textBox1).AppendText("-.");
				}
				((TextBoxBase)textBox1).AppendText("\r\n");
			}
		}
		else if (((Control)ChipType).Text.Contains("STM32"))
		{
			StreamWriter streamWriter = new StreamWriter("c:\\Ccs_base_test\\1.bat");
			string text2 = "c:\\stm32_baseV45\\DSLite.exe";
			string text3 = " -Cksum C:\\Ccs_base_test\\test.hex";
			string value = text2 + text3;
			streamWriter.WriteLine(value);
			streamWriter.Close();
			RealAction("c:\\Ccs_base_test\\1.bat", null);
			STM32FileCheckSumFlag = true;
			((TextBoxBase)textBox1).AppendText(name + "\r\n");
			((TextBoxBase)textBox1).AppendText(FileSizeText + ":" + num2 + " Kbytes\r\n");
		}
	}

	private void ChipType_DataUpdate()
	{
		if (((Control)ChipType).Text.Contains("ST") || ((Control)ChipType).Text.Contains("BAT"))
		{
			stlink.Setting(((Control)ChipType).Text, ref FilePath);
		}
		Settings.Default.McuType = ((Control)ChipType).Text;
		((SettingsBase)Settings.Default).Save();
		TypeInit();
		((Control)MecButton).Visible = false;
		if (((Control)ChipType).Text.Contains("SC"))
		{
			McuTypeIndex = 5;
			((Control)CleanChip).Enabled = false;
			((Control)Remote_Protec).Enabled = false;
			((Control)ReadUniqueID).Enabled = false;
			((Control)ReadChip).Enabled = true;
			((Control)skinRadioButton1).Text = "SC";
			((Control)skinRadioButton1).BackColor = Color.PaleTurquoise;
			((Control)skinRadioButton2).BackColor = ((Control)this).BackColor;
			((Control)skinRadioButton3).BackColor = ((Control)this).BackColor;
			if (Settings.Default.LanguageType == 0)
			{
				((ToolStripItem)toolStripStatusLabel1).Text = (((RadioButton)skinRadioButton1).Checked ? "SC烧录器:OK" : "SC烧录器:No");
			}
			else
			{
				((ToolStripItem)toolStripStatusLabel1).Text = (((RadioButton)skinRadioButton1).Checked ? "SCburn :OK" : "SCburn :No");
			}
			return;
		}
		if (((Control)ChipType).Text.Contains("ES") || ((Control)ChipType).Text.Contains("FS030"))
		{
			McuTypeIndex = 6;
			((Control)CleanChip).Enabled = false;
			((Control)Remote_Protec).Enabled = false;
			((Control)ReadUniqueID).Enabled = false;
			((Control)ReadChip).Enabled = false;
			if (((Control)ChipType).Text.Contains("ES8H0384"))
			{
				((Control)ReadChip).Enabled = true;
			}
			((Control)skinRadioButton1).Text = "ES";
			((Control)skinRadioButton1).BackColor = Color.PaleTurquoise;
			((Control)skinRadioButton2).BackColor = ((Control)this).BackColor;
			((Control)skinRadioButton3).BackColor = ((Control)this).BackColor;
			if (Settings.Default.LanguageType == 0)
			{
				_003F val = toolStripStatusLabel1;
				string text;
				if (StrburntoosName == "ES Pro")
				{
					text = (((RadioButton)skinRadioButton1).Checked ? "ES Pro烧录器:OK" : "ES Pro烧录器:No");
				}
				else
				{
					text = (((RadioButton)skinRadioButton1).Checked ? "ES烧录器:OK" : "ES烧录器:No");
				}
				((ToolStripItem)val).Text = text;
			}
			else
			{
				_003F val2 = toolStripStatusLabel1;
				string text2;
				if (StrburntoosName == "ES Pro")
				{
					text2 = (((RadioButton)skinRadioButton1).Checked ? "ESburn Pro:OK" : "ESburn Pro:No");
				}
				else
				{
					text2 = (((RadioButton)skinRadioButton1).Checked ? "ESburn OK" : "ESburn No");
				}
				((ToolStripItem)val2).Text = text2;
			}
			return;
		}
		if (((Control)ChipType).Text.Contains("FU") || ((Control)ChipType).Text.Contains("FS9236AS") || ((Control)ChipType).Text.Contains("FR") || ((Control)ChipType).Text.Contains("WM"))
		{
			McuTypeIndex = 4;
			((Control)CleanChip).Enabled = false;
			((Control)Remote_Protec).Enabled = false;
			((Control)ReadUniqueID).Enabled = false;
			((Control)ReadChip).Enabled = true;
			((Control)skinRadioButton1).Text = "F";
			((Control)skinRadioButton1).BackColor = Color.PaleTurquoise;
			((Control)skinRadioButton2).BackColor = ((Control)this).BackColor;
			((Control)skinRadioButton3).BackColor = ((Control)this).BackColor;
			if (Settings.Default.LanguageType == 0)
			{
				((ToolStripItem)toolStripStatusLabel1).Text = (((RadioButton)skinRadioButton1).Checked ? "F烧录器:OK" : "F烧录器:No");
			}
			else
			{
				((ToolStripItem)toolStripStatusLabel1).Text = (((RadioButton)skinRadioButton1).Checked ? "Fburn :OK" : "Fburn :No");
			}
			return;
		}
		if (((Control)ChipType).Text.Contains("R5F") || ((Control)ChipType).Text.Contains("R7F") || ((Control)ChipType).Text.Contains("Rx") || ((Control)ChipType).Text.Contains("LKS"))
		{
			((Control)MecButton).Visible = true;
			McuTypeIndex = 0;
			((Control)CleanChip).Enabled = false;
			((Control)Remote_Protec).Enabled = false;
			((Control)ReadUniqueID).Enabled = false;
			((Control)ReadChip).Enabled = !((Control)ChipType).Text.Contains("R7FA2L");
			if (((Control)ChipType).Text.Contains("Rx"))
			{
				((Control)skinRadioButton1).Text = "RX";
				((Control)MecButton).Visible = false;
			}
			else
			{
				((Control)skinRadioButton1).Text = "RL78";
			}
			((Control)skinRadioButton1).BackColor = Color.PaleTurquoise;
			((Control)skinRadioButton2).BackColor = ((Control)this).BackColor;
			((Control)skinRadioButton3).BackColor = ((Control)this).BackColor;
			if (StrburntoosName == "JLINK" && ((Control)ChipType).Text.Contains("Rx"))
			{
				if (Settings.Default.LanguageType == 0)
				{
					((ToolStripItem)toolStripStatusLabel1).Text = (((RadioButton)skinRadioButton1).Checked ? "JLINK烧录器:OK" : "JLINK烧录器:No");
				}
				else
				{
					((ToolStripItem)toolStripStatusLabel1).Text = (((RadioButton)skinRadioButton1).Checked ? "JLINK :OK" : "JLINK :No");
				}
			}
			else if (StrburntoosName == "EZ-CUBE3")
			{
				if (Settings.Default.LanguageType == 0)
				{
					((ToolStripItem)toolStripStatusLabel1).Text = (((RadioButton)skinRadioButton1).Checked ? "EZCUBE3烧录器:OK" : "EZCUBE3烧录器:No");
				}
				else
				{
					((ToolStripItem)toolStripStatusLabel1).Text = (((RadioButton)skinRadioButton1).Checked ? "EZCUBE3 :OK" : "EZCUBE3 :No");
				}
			}
			else if (StrburntoosName == "E2 Lite")
			{
				if (Settings.Default.LanguageType == 0)
				{
					((ToolStripItem)toolStripStatusLabel1).Text = (((RadioButton)skinRadioButton1).Checked ? "E2 Lite烧录器:OK" : "E2 Lite烧录器:No");
				}
				else
				{
					((ToolStripItem)toolStripStatusLabel1).Text = (((RadioButton)skinRadioButton1).Checked ? "E2 Lite :OK" : "E2 Lite :No");
				}
			}
			return;
		}
		if (((Control)ChipType).Text.Contains("STM") || ((Control)ChipType).Text.Contains("BAT32G"))
		{
			((Control)skinRadioButton1).Text = "ST";
			McuTypeIndex = 1;
			((Control)CleanChip).Enabled = false;
			((Control)Remote_Protec).Enabled = false;
			if (((Control)ChipType).Text.Contains("STM8"))
			{
				((Control)ReadUniqueID).Enabled = true;
				((Control)ReadChip).Enabled = true;
				((Control)ChipType).Text = Settings.Default.McuType;
				stlink.Setting(((Control)ChipType).Text, ref FilePath);
				TypeInit();
				stlink.GetIdFunc("PROGRAM MEMORY");
			}
			else
			{
				((Control)ReadUniqueID).Enabled = false;
				((Control)ReadChip).Enabled = ((Control)ChipType).Text.Contains("BAT32G137GH") || ((Control)ChipType).Text.Contains("BAT32G135");
			}
			((Control)skinRadioButton1).BackColor = Color.PaleTurquoise;
			((Control)skinRadioButton2).BackColor = ((Control)this).BackColor;
			((Control)skinRadioButton3).BackColor = ((Control)this).BackColor;
			if (Settings.Default.LanguageType == 0)
			{
				((ToolStripItem)toolStripStatusLabel1).Text = (((RadioButton)skinRadioButton1).Checked ? "ST烧录器：已连接" : "ST烧录器：未连接");
			}
			else
			{
				((ToolStripItem)toolStripStatusLabel1).Text = (((RadioButton)skinRadioButton1).Checked ? "STburnBox:OK" : "STburnBox:No");
			}
			((ToolStripItem)toolStripStatusLabel1).ForeColor = (((RadioButton)skinRadioButton1).Checked ? Color.Green : ((Control)this).ForeColor);
			return;
		}
		if (((Control)ChipType).Text.Contains("TMS") || ((Control)ChipType).Text.Contains("HXS") || ((Control)ChipType).Text.Contains("EDC") || ((Control)ChipType).Text.Contains("EDD"))
		{
			McuTypeIndex = 2;
			((Control)ReadChip).Enabled = true;
			((Control)CleanChip).Enabled = false;
			((Control)Remote_Protec).Enabled = false;
			((Control)ReadUniqueID).Enabled = false;
			((Control)skinRadioButton1).BackColor = ((Control)this).BackColor;
			((Control)skinRadioButton2).BackColor = Color.PaleTurquoise;
			((Control)skinRadioButton3).BackColor = ((Control)this).BackColor;
			if (Settings.Default.LanguageType == 0)
			{
				if (StrburntoosName == "DAP")
				{
					((ToolStripItem)toolStripStatusLabel1).Text = (((RadioButton)skinRadioButton2).Checked ? "DAP：已连接" : "DAP：未连接");
				}
				else if (StrburntoosName == "XDS110")
				{
					((ToolStripItem)toolStripStatusLabel1).Text = (((RadioButton)skinRadioButton2).Checked ? "XDS110：已连接" : "XDS110：未连接");
				}
				else if (StrburntoosName == "XDS100v3")
				{
					((ToolStripItem)toolStripStatusLabel1).Text = (((RadioButton)skinRadioButton2).Checked ? "XDS100V3：已连接" : "XDS100V3：未连接");
				}
				else if (StrburntoosName == "DSP")
				{
					((ToolStripItem)toolStripStatusLabel1).Text = (((RadioButton)skinRadioButton2).Checked ? "XDS100V2：已连接" : "XDS100V2：未连接");
				}
			}
			else if (StrburntoosName == "DAP")
			{
				((ToolStripItem)toolStripStatusLabel1).Text = (((RadioButton)skinRadioButton2).Checked ? "DAP:OK" : "DAP:No");
			}
			else if (StrburntoosName == "XDS110")
			{
				((ToolStripItem)toolStripStatusLabel1).Text = (((RadioButton)skinRadioButton2).Checked ? "XDS110:OK" : "XDS110:No");
			}
			else if (StrburntoosName == "XDS100v3")
			{
				((ToolStripItem)toolStripStatusLabel1).Text = (((RadioButton)skinRadioButton2).Checked ? "XDS100V3:OK" : "XDS100V3:No");
			}
			else if (StrburntoosName == "DSP")
			{
				((ToolStripItem)toolStripStatusLabel1).Text = (((RadioButton)skinRadioButton2).Checked ? "XDS100V2:OK" : "XDS100V2:No");
			}
			((ToolStripItem)toolStripStatusLabel1).ForeColor = (((RadioButton)skinRadioButton2).Checked ? Color.Green : ((Control)this).ForeColor);
			return;
		}
		McuTypeIndex = 3;
		((Control)ReadChip).Enabled = true;
		((Control)CleanChip).Enabled = false;
		((Control)Remote_Protec).Enabled = false;
		((Control)ReadUniqueID).Enabled = false;
		((Control)skinRadioButton1).BackColor = ((Control)this).BackColor;
		((Control)skinRadioButton2).BackColor = ((Control)this).BackColor;
		((Control)skinRadioButton3).BackColor = Color.PaleTurquoise;
		if (StrburntoosName == "MesDown")
		{
			if (Settings.Default.LanguageType == 0)
			{
				((ToolStripItem)toolStripStatusLabel1).Text = (((RadioButton)skinRadioButton3).Checked ? "MesDown烧录器:OK" : "MesDown烧录器:No");
			}
			else
			{
				((ToolStripItem)toolStripStatusLabel1).Text = (((RadioButton)skinRadioButton3).Checked ? "MesDown BurnTool:OK" : "MesDown BurnTool:No");
			}
		}
		else if (Settings.Default.LanguageType == 0)
		{
			((ToolStripItem)toolStripStatusLabel1).Text = (((RadioButton)skinRadioButton3).Checked ? "EE烧录器：已连接" : "EE烧录器：未连接");
		}
		else
		{
			((ToolStripItem)toolStripStatusLabel1).Text = (((RadioButton)skinRadioButton3).Checked ? "EEburnBox:OK" : "EEburnBox:No");
		}
		((ToolStripItem)toolStripStatusLabel1).ForeColor = (((RadioButton)skinRadioButton3).Checked ? Color.Green : ((Control)this).ForeColor);
	}

	private void ChipType_SelectedIndexChanged(object sender, EventArgs e)
	{
		ChipType_DataUpdate();
	}

	private void CmdInit()
	{
		ExitStdOutput += ExitStdOutputAction;
		ReadStdOutput += ReadStdOutputAction;
		ReadErrOutput += ReadErrOutputAction;
	}

	private void MainForm_Load(object sender, EventArgs e)
	{
		//IL_03b5: Unknown result type (might be due to invalid IL or missing references)
		try
		{
			if (File.Exists("c:\\Ccs_base_test\\f28023.ccxml"))
			{
				FileInfo fileInfo = new FileInfo("c:\\Ccs_base_test\\f28023.ccxml");
				if (fileInfo.LastWriteTime.Year != 2024)
				{
					Settings.Default.FirstBoot = true;
				}
			}
			if (File.Exists("c:\\Ccs_base_test\\TMS320F28023.ccxml"))
			{
				FileInfo fileInfo2 = new FileInfo("c:\\Ccs_base_test\\TMS320F28023.ccxml");
				if (fileInfo2.LastWriteTime.Year != 2022)
				{
					Settings.Default.FirstBoot = true;
				}
			}
			string text = Environment.CurrentDirectory + "\\Ccs_base_test_Setup.exe";
			string text2 = Environment.CurrentDirectory + "\\stm32_base_Setup.exe";
			string path = "C:\\Ccs_base_test\\setup.hash";
			string setupSignature = GetSetupSignature(text, text2);
			bool flag;
			try
			{
				flag = !File.Exists(path) || File.ReadAllText(path).Trim() != setupSignature;
			}
			catch
			{
				flag = true;
			}
			if (File.Exists(text) && (flag || !Directory.Exists("C:\\Ccs_base_test\\drivers\\jlink_drivers") || !Directory.Exists("C:\\Ccs_base_test\\fuburn") || !Directory.Exists("C:\\Ccs_base_test\\jlinkburn") || !Directory.Exists("C:\\Ccs_base_test\\zwburn") || !Directory.Exists("C:\\Ccs_base_test\\openocd") || !Directory.Exists("C:\\Ccs_base_test") || !Directory.Exists("C:\\Ccs_base_test\\program") || !Directory.Exists("C:\\stm32_baseV45") || !Directory.Exists("C:\\Ccs_base_test\\ccs_base") || !File.Exists("C:\\Ccs_base_test\\openocd\\bin\\V2.5.24_d3.me") || !File.Exists("C:\\Ccs_base_test\\openocd\\bin\\haawkingC.log") || !File.Exists("C:\\Ccs_base_test\\openocd\\bin\\haawkingD.log") || !File.Exists("C:\\Ccs_base_test\\openocd\\bin\\haawkingEDD_XDS.log") || !File.Exists("C:\\Ccs_base_test\\openocd\\bin\\haawkingEDD_DAP.log") || !File.Exists("c:\\Ccs_base_test\\fuburn\\burnF2.bat") || !File.Exists("c:\\Ccs_base_test\\xds110reset.exe") || !File.Exists("c:\\Ccs_base_test\\common\\targetdb\\connections\\TIXDS100v3_Dot7_Connection.xml") || !File.Exists("c:\\Ccs_base_test\\f280025.ccxml") || !File.Exists("c:\\Ccs_base_test\\TMS320F28023.ccxml") || !File.Exists("c:\\Ccs_base_test\\TMS320F280025.ccxml") || !File.Exists("c:\\Ccs_base_test\\f2800137.ccxml") || !File.Exists("C:\\Ccs_base_test\\zwburn\\mcu\\BAT32G133.board") || !File.Exists("C:\\Ccs_base_test\\zwburn\\mcu\\BAT32G137.board") || !File.Exists("C:\\Ccs_base_test\\zwburn\\mcu\\BAT32G139.board") || !File.Exists("C:\\Ccs_base_test\\zwburn\\mcu\\BAT32G139.b") || !File.Exists("C:\\stm32_baseV45\\DSLite.exe") || Settings.Default.FirstBoot))
			{
				StreamWriter streamWriter = new StreamWriter(Environment.CurrentDirectory + "\\ccs.bat");
				string value = "@echo off\r\n Ccs_base_test_Setup.exe";
				streamWriter.WriteLine(value);
				streamWriter.Close();
				Process process = Process.Start(Environment.CurrentDirectory + "\\ccs.bat");
				process.WaitForExit();
				process.Close();
				streamWriter = new StreamWriter(Environment.CurrentDirectory + "\\stm32.bat");
				value = "@echo off\r\n stm32_base_Setup.exe";
				streamWriter.WriteLine(value);
				streamWriter.Close();
				Process process2 = Process.Start(Environment.CurrentDirectory + "\\stm32.bat");
				process2.WaitForExit();
				process2.Close();
				File.Copy(Environment.CurrentDirectory + "\\JLinkDevices.xml", "C:\\Ccs_base_test\\SWM\\JLinkDevices.xml", overwrite: true);
				if (Directory.Exists("C:\\Ccs_base_test"))
				{
					File.WriteAllText(path, setupSignature);
				}
				Settings.Default.FirstBoot = false;
				((SettingsBase)Settings.Default).Save();
			}
			Thread thread = new Thread(() =>
			{
				FindDevices();
			});
			thread.IsBackground = true;
			thread.Start();
		}
		catch (Exception ex)
		{
			MessageBox.Show(ex.ToString());
		}
	}

	private static string GetSetupSignature(params string[] files)
	{
		StringBuilder stringBuilder = new StringBuilder();
		foreach (string path in files)
		{
			if (!File.Exists(path))
			{
				stringBuilder.Append("missing;");
				continue;
			}
			using (SHA256 sHA = SHA256.Create())
			{
				using FileStream inputStream = new FileStream(path, FileMode.Open, FileAccess.Read, FileShare.Read);
				stringBuilder.Append(BitConverter.ToString(sHA.ComputeHash(inputStream)).Replace("-", ""));
			}
			stringBuilder.Append(";");
		}
		return stringBuilder.ToString();
	}

	private void RealAction(string StartFileName, string StartFileArg)
	{
		//IL_013d: Unknown result type (might be due to invalid IL or missing references)
		try
		{
			Process process = new Process();
			if (!StartFileName.Contains("DSLite.exe"))
			{
				process.StartInfo.FileName = StartFileName;
				process.StartInfo.Arguments = StartFileArg;
			}
			else
			{
				string value = StartFileName + " " + StartFileArg;
				batFile = Path.Combine("C:\\Ccs_base_test", "rundsp.bat");
				using (StreamWriter streamWriter = new StreamWriter(batFile, append: false))
				{
					streamWriter.WriteLine(value);
				}
				process.StartInfo.FileName = batFile;
			}
			process.StartInfo.CreateNoWindow = true;
			process.StartInfo.UseShellExecute = false;
			process.StartInfo.RedirectStandardInput = true;
			process.StartInfo.RedirectStandardOutput = true;
			process.StartInfo.RedirectStandardError = true;
			process.OutputDataReceived += p_OutputDataReceived;
			process.ErrorDataReceived += p_ErrorDataReceived;
			process.EnableRaisingEvents = true;
			process.Exited += CmdProcess_Exited;
			process.Start();
			_burnProc = process;
			process.BeginErrorReadLine();
			process.BeginOutputReadLine();
		}
		catch (Exception ex)
		{
			MessageBox.Show(ex.Message);
		}
	}

	private void StartProcessAsAdmin(string fileName, string arguments)
	{
		//IL_0072: Unknown result type (might be due to invalid IL or missing references)
		//IL_005b: Unknown result type (might be due to invalid IL or missing references)
		ProcessStartInfo processStartInfo = new ProcessStartInfo(fileName, arguments);
		processStartInfo.Verb = "runas";
		processStartInfo.UseShellExecute = true;
		try
		{
			Process.Start(processStartInfo);
		}
		catch (Win32Exception ex)
		{
			if (ex.NativeErrorCode == 1223)
			{
				if (Settings.Default.LanguageType == 0)
				{
					MessageBox.Show("操作已取消。烧录需要管理员权限，请右键点击程序并选择「以管理员身份运行」。", "权限不足", (MessageBoxButtons)0, (MessageBoxIcon)48);
				}
				else
				{
					MessageBox.Show("Operation cancelled. Administrator privileges are required for burning. Please right-click the program and select \"Run as administrator\".", "Insufficient Permissions", (MessageBoxButtons)0, (MessageBoxIcon)48);
				}
				return;
			}
			throw;
		}
	}

	private void p_OutputDataReceived(object sender, DataReceivedEventArgs e)
	{
		if (e.Data != null)
		{
			string text = (string)((Control)ChipType).Invoke((Delegate)(Func<string>)(() => ((Control)ChipType).Text));
			((Control)this).Invoke((Delegate)ReadStdOutput, new object[1] { e.Data });
		}
	}

	private void p_ErrorDataReceived(object sender, DataReceivedEventArgs e)
	{
		if (e.Data == null)
		{
			return;
		}
		((Control)this).Invoke((Delegate)ReadErrOutput, new object[1] { e.Data });
		if (!((Control)ChipType).InvokeRequired)
		{
			return;
		}
		string text = (string)((Control)ChipType).Invoke((Delegate)(Func<string>)(() => ((Control)ChipType).Text));
		if (text.Contains("BAT32G") || (text.Contains("TMS320F280023") && e.Data != ""))
		{
			((Control)textBox1).Invoke((Delegate)(Action)(() =>
			{
				((TextBoxBase)textBox1).AppendText(e.Data + "\n\r");
			}));
		}
	}

	private void Timer1_Tick(object sender, EventArgs e)
	{
	}

	private void languageDropButton_Click(object sender, EventArgs e)
	{
	}

	public static long CalculateHexFileChecksum(string filePath)
	{
		string[] array = File.ReadAllLines(filePath);
		long num = 0L;
		string[] array2 = array;
		foreach (string text in array2)
		{
			string[] array3 = text.Split(new char[1] { ' ' }, StringSplitOptions.RemoveEmptyEntries);
			string[] array4 = array3;
			foreach (string text2 in array4)
			{
				if (ushort.TryParse(text2, NumberStyles.HexNumber, CultureInfo.InvariantCulture, out var result))
				{
					num = checked(num + result);
					continue;
				}
				throw new FormatException("无效的十六进制值: " + text2);
			}
		}
		return num;
	}

	public static ushort CalculateBinFileChecksum(string filePath)
	{
		try
		{
			byte[] array = File.ReadAllBytes(filePath);
			if (array.Length % 2 != 0)
			{
				throw new InvalidDataException("BIN 文件大小不是偶数，无法按双字节计算校验和");
			}
			ushort num = 0;
			for (int i = 0; i < array.Length; i += 2)
			{
				ushort num2 = (ushort)((array[i] << 8) | array[i + 1]);
				num += num2;
			}
			return num;
		}
		catch (Exception ex)
		{
			Console.WriteLine("计算校验和时出错: " + ex.Message);
			throw;
		}
	}

	public void AppendTextBox1Text(string text)
	{
		((TextBoxBase)textBox1).AppendText(text);
	}

	public void FormMessgboxShowText(string text)
	{
		//IL_0002: Unknown result type (might be due to invalid IL or missing references)
		MessageBox.Show(text);
	}

	private void loadFileButton_Click(object sender, EventArgs e)
	{
		//IL_0001: Unknown result type (might be due to invalid IL or missing references)
		//IL_0007: Expected Obj, but got Unknown
		//IL_0021: Unknown result type (might be due to invalid IL or missing references)
		//IL_0027: Invalid comparison between Unknown and I4
		OpenFileDialog val = new OpenFileDialog();
		try
		{
			((FileDialog)val).Filter = "所有文件(*.*)|*.*";
			((FileDialog)val).Title = "选择文件";
			if ((int)((CommonDialog)val).ShowDialog() == 1)
			{
				LoadFilePath = new string[1] { ((FileDialog)val).FileName };
				LoadMegFile(LoadFilePath, FirstFlag: true);
			}
		}
		finally
		{
			((IDisposable)val)?.Dispose();
		}
	}

	private void ExitStdOutputAction(string result)
	{
		//IL_0300: Unknown result type (might be due to invalid IL or missing references)
		//IL_027a: Unknown result type (might be due to invalid IL or missing references)
		//IL_01cf: Unknown result type (might be due to invalid IL or missing references)
		//IL_05b8: Unknown result type (might be due to invalid IL or missing references)
		//IL_0531: Unknown result type (might be due to invalid IL or missing references)
		//IL_09c9: Unknown result type (might be due to invalid IL or missing references)
		//IL_093d: Unknown result type (might be due to invalid IL or missing references)
		//IL_0b8e: Unknown result type (might be due to invalid IL or missing references)
		//IL_0b4b: Unknown result type (might be due to invalid IL or missing references)
		//IL_0b34: Unknown result type (might be due to invalid IL or missing references)
		//IL_0c0b: Unknown result type (might be due to invalid IL or missing references)
		//IL_0e17: Unknown result type (might be due to invalid IL or missing references)
		//IL_0d7c: Unknown result type (might be due to invalid IL or missing references)
		//IL_0f44: Unknown result type (might be due to invalid IL or missing references)
		//IL_0d07: Unknown result type (might be due to invalid IL or missing references)
		//IL_0ccb: Unknown result type (might be due to invalid IL or missing references)
		//IL_0eb9: Unknown result type (might be due to invalid IL or missing references)
		//IL_0e7d: Unknown result type (might be due to invalid IL or missing references)
		if (((Control)ChipType).Text.Contains("SWM"))
		{
			((TextBoxBase)textBox1).AppendText(result + "\r\n");
		}
		else if (((Control)ChipType).Text.Contains("SC"))
		{
			progressBar1.Value = 0;
			ProgressValue = 0;
		}
		else if (((Control)ChipType).Text.Contains("HXS") || ((Control)ChipType).Text.Contains("EDC") || ((Control)ChipType).Text.Contains("EDD"))
		{
			if (CheckSum != null)
			{
				progressBar1.Value = 100;
				ProgressValue = 100;
				watch.Stop();
				if (ReadDspFlag == 1)
				{
					ReadDspFlag = 0;
					BurnOkFlag = true;
					string text = null;
					text = ((Settings.Default.LanguageType != 0) ? ("ReadSuccess " + CheckSumText + ":0x" + CheckSum.ToUpper() + "\r\n") : ("读取成功 " + CheckSumText + ":0x" + CheckSum.ToUpper() + "\r\n"));
					((TextBoxBase)textBox1).AppendText(text);
					MessageBox.Show(((Control)ChipType).Text + "\r\n" + text, "Success", (MessageBoxButtons)0, (MessageBoxIcon)64);
				}
				else if (CheckSum.ToUpper() != CheckSumHxs.ToString("X4").ToUpper())
				{
					string text2 = BurnFailText + " " + CheckSumText + ":0x" + CheckSum.ToUpper() + "\r\n";
					((TextBoxBase)textBox1).AppendText(text2);
					MessageBox.Show(((Control)ChipType).Text + "\r\n" + text2, "Fail", (MessageBoxButtons)0, (MessageBoxIcon)16);
				}
				else
				{
					BurnOkFlag = true;
					string text3 = BurnSuccessText + " " + CheckSumText + ":0x" + CheckSum.ToUpper() + "\r\n";
					((TextBoxBase)textBox1).AppendText(text3);
					MessageBox.Show(((Control)ChipType).Text + "\r\n" + text3, "Success", (MessageBoxButtons)0, (MessageBoxIcon)64);
				}
				Console.WriteLine("HXS代码结束时间：{0}(毫秒)", watch.ElapsedMilliseconds);
				if (Settings.Default.LanguageType == 0)
				{
					((TextBoxBase)textBox1).AppendText("耗时：" + (double)(watch.ElapsedMilliseconds / 1000) + "(秒)\r\n");
				}
				else
				{
					((TextBoxBase)textBox1).AppendText("Time consumed：" + (double)(watch.ElapsedMilliseconds / 1000) + "(S)\r\n");
				}
				CheckSum = null;
			}
			else if (File.Exists("C:\\Ccs_base_test\\openocd\\bin\\read_chip.bin"))
			{
				ushort num = Hxs_ComputeBinChecksum("C:\\Ccs_base_test\\openocd\\bin\\read_chip.bin", ((Control)ChipType).Text);
				progressBar1.Value = 100;
				ProgressValue = 100;
				watch.Stop();
				Console.WriteLine("HXS代码结束时间：{0}(毫秒)", watch.ElapsedMilliseconds);
				if (Settings.Default.LanguageType == 0)
				{
					((TextBoxBase)textBox1).AppendText("耗时：" + (double)(watch.ElapsedMilliseconds / 1000) + "(秒)\r\n");
				}
				else
				{
					((TextBoxBase)textBox1).AppendText("Time consumed：" + (double)(watch.ElapsedMilliseconds / 1000) + "(S)\r\n");
				}
				if (num != CheckSumHxs)
				{
					string text4 = BurnFailText + " " + CheckSumText + ":0x" + num.ToString("X4") + "\r\n";
					((TextBoxBase)textBox1).AppendText(text4);
					MessageBox.Show(((Control)ChipType).Text + "\r\n" + text4, "Fail", (MessageBoxButtons)0, (MessageBoxIcon)16);
				}
				else
				{
					BurnOkFlag = true;
					string text5 = BurnSuccessText + " " + CheckSumText + ":0x" + num.ToString("X4") + "\r\n";
					((TextBoxBase)textBox1).AppendText(text5);
					MessageBox.Show(((Control)ChipType).Text + "\r\n" + text5, "Success", (MessageBoxButtons)0, (MessageBoxIcon)64);
				}
			}
			else
			{
				progressBar1.Value = 100;
				ProgressValue = 100;
				watch.Stop();
				Console.WriteLine("HXS代码结束时间：{0}(毫秒)", watch.ElapsedMilliseconds);
				((TextBoxBase)textBox1).AppendText("耗时：" + (double)(watch.ElapsedMilliseconds / 1000) + "(秒)\r\n");
			}
			for (int i = 0; i < 60; i++)
			{
				((TextBoxBase)textBox1).AppendText("-");
			}
			((TextBoxBase)textBox1).AppendText("\r\n");
			((TextBoxBase)textBox1).ScrollToCaret();
		}
		else if (((Control)ChipType).Text.Contains("FS9236AS"))
		{
			((TextBoxBase)textBox1).AppendText(result + "\r\n");
			Environment.CurrentDirectory = AppDomain.CurrentDomain.BaseDirectory + "\\Exe";
			Fs9236ShowResult();
		}
		else if (((Control)ChipType).Text.Contains("FU") || ((Control)ChipType).Text.Contains("FR") || ((Control)ChipType).Text.Contains("WM"))
		{
			((TextBoxBase)textBox1).AppendText(result + "\r\n");
			Environment.CurrentDirectory = AppDomain.CurrentDomain.BaseDirectory + "\\Exe";
		}
		else if (!((Control)ChipType).Text.Contains("Rx23T5") && !((Control)ChipType).Text.Contains("Rx24T"))
		{
			if (((Control)ChipType).Text.Contains("BAT32G"))
			{
				if (File.Exists("C:\\Ccs_base_test\\zwburn\\ck\\ck.hex"))
				{
					ushort num2 = Bat_ComputeHexChecksum("C:\\Ccs_base_test\\zwburn\\ck\\ck.hex", ((Control)ChipType).Text);
					File.Delete("C:\\Ccs_base_test\\zwburn\\ck\\ck.hex");
					progressBar1.Value = 100;
					ProgressValue = 100;
					watch.Stop();
					Console.WriteLine("STM32代码结束时间：{0}(毫秒)", watch.ElapsedMilliseconds);
					((TextBoxBase)textBox1).AppendText("烧录耗时：" + (double)(watch.ElapsedMilliseconds / 1000) + "(秒)\r\n");
					if (BAT32G_EE_FLAG)
					{
						CheckSumGAT32G[0] = num2;
						string text6 = BurnSuccessText + "\r\nCodeFlash cksum: 0x" + CheckSumGAT32G[0].ToString("X4") + "\r\nDataFlash cksum: 0x" + CheckSumGAT32G[1].ToString("X4") + "\r\nDevice Checksum: 0x" + CheckSumGAT32G[2].ToString("X4") + "\r\n";
						((TextBoxBase)textBox1).AppendText(text6);
						String_RFP_checksum = text6;
						MessageBox.Show(((Control)ChipType).Text + "\r\n" + String_RFP_checksum, "Success", (MessageBoxButtons)0, (MessageBoxIcon)64);
					}
					else
					{
						string text7 = BurnSuccessText + " " + CheckSumText + ":0x" + num2.ToString("X4") + "\r\n";
						((TextBoxBase)textBox1).AppendText(text7);
						String_RFP_checksum = text7;
						MessageBox.Show(((Control)ChipType).Text + "\r\n" + String_RFP_checksum, "Success", (MessageBoxButtons)0, (MessageBoxIcon)64);
					}
					for (int j = 0; j < 60; j++)
					{
						((TextBoxBase)textBox1).AppendText("-");
					}
					((TextBoxBase)textBox1).AppendText("\r\n");
					((TextBoxBase)textBox1).ScrollToCaret();
				}
				if (File.Exists("C:\\Ccs_base_test\\zwburn\\user_files\\BurnOut.sim"))
				{
					File.Delete("C:\\Ccs_base_test\\zwburn\\user_files\\BurnOut.sim");
				}
				if (File.Exists("C:\\Ccs_base_test\\zwburn\\user_files\\BurnOut.out"))
				{
					File.Delete("C:\\Ccs_base_test\\zwburn\\user_files\\BurnOut.out");
				}
			}
			else if (((Control)ChipType).Text.Contains("LKS32MC07"))
			{
				progressBar1.Value = 100;
				ProgressValue = 100;
				watch.Stop();
				((TextBoxBase)textBox1).AppendText("耗时：" + (double)watch.ElapsedMilliseconds / 1000.0 + "(秒)\r\n");
				string text8 = null;
				if (File.Exists("C:\\Ccs_base_test\\readback.hex"))
				{
					text8 = "C:\\Ccs_base_test\\readback.hex";
				}
				else if (File.Exists("C:\\Ccs_base_test\\readback.bin"))
				{
					text8 = "C:\\Ccs_base_test\\readback.bin";
				}
				if (Connect_Error)
				{
					if (Settings.Default.LanguageType == 0)
					{
						MessageBox.Show("连接芯片失败，请检查接线", "Error", (MessageBoxButtons)0, (MessageBoxIcon)16);
					}
					else
					{
						MessageBox.Show("Failed to connect to the chip. Please check the wiring.", "Error", (MessageBoxButtons)0, (MessageBoxIcon)16);
					}
				}
				else if (text8 == null)
				{
					((TextBoxBase)textBox1).AppendText(BurnFailText + "：未生成回读文件\r\n");
					MessageBox.Show("未生成回读文件，无法校验\r\nNo readback file generated", BurnFailText, (MessageBoxButtons)0, (MessageBoxIcon)16);
				}
				else
				{
					byte[] array = File.ReadAllBytes(text8);
					if (array.Length != 131072)
					{
						string text9 = BurnFailText + "：回读长度 " + array.Length + " 字节，应为 131072\r\n";
						((TextBoxBase)textBox1).AppendText(text9);
						MessageBox.Show(((Control)ChipType).Text + "\r\n" + text9, BurnFailText, (MessageBoxButtons)0, (MessageBoxIcon)16);
					}
					else
					{
						uint num3 = Crc32LKS(array, array.Length);
						bool flag = array[131068] != byte.MaxValue || array[131069] != byte.MaxValue || array[131070] != byte.MaxValue || array[131071] != byte.MaxValue;
						if (lksIsReadAction)
						{
							if (flag)
							{
								if (Settings.Default.LanguageType == 0)
								{
									string text10 = "芯片已加密，无法读取内部程序。\r\n请先烧录一次（软件会自动解密），然后再读取。\r\n";
									((TextBoxBase)textBox1).AppendText(text10);
									MessageBox.Show(((Control)ChipType).Text + "\r\n芯片已加密，无法读取内部程序。\r\n请先烧录一次（软件会自动解密），然后再读取。", "提示", (MessageBoxButtons)0, (MessageBoxIcon)48);
								}
								else
								{
									string text11 = "The chip is encrypted, so its program cannot be read.\r\nPlease burn once (the software will unlock it automatically), then read again.\r\n";
									((TextBoxBase)textBox1).AppendText(text11);
									MessageBox.Show(((Control)ChipType).Text + "\r\nThe chip is encrypted, so its program cannot be read.\r\nPlease burn once (the software will unlock it automatically), then read again.", "Info", (MessageBoxButtons)0, (MessageBoxIcon)48);
								}
							}
							else
							{
								string text12 = "读取成功 " + CheckSumText + ":0x" + num3.ToString("X8") + "\r\n";
								((TextBoxBase)textBox1).AppendText(text12);
								MessageBox.Show(((Control)ChipType).Text + "\r\n" + text12, "Success", (MessageBoxButtons)0, (MessageBoxIcon)64);
							}
						}
						else if (num3 == lksFileCrc)
						{
							BurnOkFlag = true;
							string text13 = BurnSuccessText + " " + CheckSumText + ":0x" + num3.ToString("X8") + "\r\n";
							((TextBoxBase)textBox1).AppendText(text13);
							MessageBox.Show(((Control)ChipType).Text + "\r\n" + text13, "Success", (MessageBoxButtons)0, (MessageBoxIcon)64);
						}
						else if (num3 == 3426741591u)
						{
							if (Settings.Default.LanguageType == 0)
							{
								string text14 = "芯片已加密，本次只完成了自动解密，程序还没有烧录进去。\r\n请重新加载文件，然后再点击烧录。\r\n";
								((TextBoxBase)textBox1).AppendText(text14);
								MessageBox.Show(((Control)ChipType).Text + "\r\n芯片已加密，本次只完成了自动解密，程序还没有烧录进去。\r\n请重新加载文件，然后再点击烧录。", "提示", (MessageBoxButtons)0, (MessageBoxIcon)64);
							}
							else
							{
								string text15 = "The chip is encrypted. It has been automatically unlocked, but the program was not burned.\r\nPlease reload the file and burn again.\r\n";
								((TextBoxBase)textBox1).AppendText(text15);
								MessageBox.Show(((Control)ChipType).Text + "\r\nThe chip is encrypted. It has been automatically unlocked, but the program was not burned.\r\nPlease reload the file and burn again.", "Info", (MessageBoxButtons)0, (MessageBoxIcon)64);
							}
						}
						else
						{
							string text16 = BurnFailText + " 回读:0x" + num3.ToString("X8") + " 文件:0x" + lksFileCrc.ToString("X8") + "\r\n";
							((TextBoxBase)textBox1).AppendText(text16);
							MessageBox.Show(((Control)ChipType).Text + "\r\n" + text16, "Fail", (MessageBoxButtons)0, (MessageBoxIcon)16);
						}
					}
				}
				Connect_Error = false;
				lksIsReadAction = false;
				progressBar1.Value = 100;
				ProgressValue = 100;
			}
		}
		BurnRunFlag = false;
	}

	private void DeleteLksReadbackFiles()
	{
		try
		{
			if (File.Exists("C:\\Ccs_base_test\\readback.hex"))
			{
				File.Delete("C:\\Ccs_base_test\\readback.hex");
			}
			if (File.Exists("C:\\Ccs_base_test\\readback.bin"))
			{
				File.Delete("C:\\Ccs_base_test\\readback.bin");
			}
		}
		catch
		{
		}
	}

	private bool IsBurnProcRunning()
	{
		try
		{
			return _burnProc != null && !_burnProc.HasExited;
		}
		catch
		{
			return false;
		}
	}

	private void ReadStdOutputAction(string result)
	{
		//IL_00ef: Unknown result type (might be due to invalid IL or missing references)
		//IL_01fd: Unknown result type (might be due to invalid IL or missing references)
		//IL_1e60: Unknown result type (might be due to invalid IL or missing references)
		//IL_10e1: Unknown result type (might be due to invalid IL or missing references)
		//IL_0cdf: Unknown result type (might be due to invalid IL or missing references)
		//IL_0ba5: Unknown result type (might be due to invalid IL or missing references)
		//IL_1548: Unknown result type (might be due to invalid IL or missing references)
		//IL_1055: Unknown result type (might be due to invalid IL or missing references)
		//IL_1fa6: Unknown result type (might be due to invalid IL or missing references)
		//IL_128c: Unknown result type (might be due to invalid IL or missing references)
		//IL_1623: Unknown result type (might be due to invalid IL or missing references)
		//IL_160f: Unknown result type (might be due to invalid IL or missing references)
		//IL_1e0c: Unknown result type (might be due to invalid IL or missing references)
		//IL_1680: Unknown result type (might be due to invalid IL or missing references)
		//IL_1671: Unknown result type (might be due to invalid IL or missing references)
		//IL_144e: Unknown result type (might be due to invalid IL or missing references)
		//IL_1420: Unknown result type (might be due to invalid IL or missing references)
		//IL_1a53: Unknown result type (might be due to invalid IL or missing references)
		//IL_1941: Unknown result type (might be due to invalid IL or missing references)
		//IL_1d5a: Unknown result type (might be due to invalid IL or missing references)
		Console.WriteLine(result);
		if (((Control)ChipType).Text.Contains("SC"))
		{
			((TextBoxBase)textBox1).AppendText(result + "\r\n");
			if (result.Contains("Flashing..."))
			{
				progressBar1.Value = 80;
				ProgressValue = 80;
			}
			if (result.Contains("Flash succ!"))
			{
				progressBar1.Value = 100;
				ProgressValue = 100;
			}
		}
		else if (((Control)ChipType).Text.Contains("SWM"))
		{
			Console.WriteLine(result);
			if (result.Contains("Error"))
			{
				((TextBoxBase)textBox1).AppendText(result + "\r\n");
				MessageBox.Show(((Control)ChipType).Text + "Burn fail!");
			}
			if (SWMburnTwice == 1)
			{
				if (result.Contains("Programming range 0x70000000 - 0x7000FFFF (  1 Sector, 64 KB)"))
				{
					progressBar1.Value = 60;
					((TextBoxBase)textBox1).AppendText(result + "\r\n");
				}
				if (result.Contains("Programming range 0x70010000 - 0x7001FFFF (  1 Sector, 64 KB)"))
				{
					progressBar1.Value = 70;
					((TextBoxBase)textBox1).AppendText(result + "\r\n");
				}
				if (result.Contains("Programming range 0x70020000 - 0x7002FFFF (  1 Sector, 64 KB)"))
				{
					progressBar1.Value = 80;
					((TextBoxBase)textBox1).AppendText(result + "\r\n");
				}
				if (result.Contains("J-Flash V7.00: Target programmed and verified successfully"))
				{
					progressBar1.Value = 100;
					((TextBoxBase)textBox1).AppendText(result + "\r\n");
					MessageBox.Show(((Control)ChipType).Text + "Burn Successfully!");
					SWMburnTwice = 0;
				}
			}
			else if (SWMburnTwice == 0)
			{
				if (result.Contains("Start of flash programming"))
				{
					progressBar1.Value = 10;
					((TextBoxBase)textBox1).AppendText(result + "\r\n");
				}
				if (result.Contains("Programming range 0x00000000 - 0x00007FFF ( 64 Sectors, 32 KB)"))
				{
					progressBar1.Value = 20;
					((TextBoxBase)textBox1).AppendText(result + "\r\n");
				}
				if (result.Contains("Programming range 0x00008000 - 0x0000A9FF ( 21 Sectors, 10 KB)"))
				{
					progressBar1.Value = 30;
					((TextBoxBase)textBox1).AppendText(result + "\r\n");
				}
				if (result.Contains("J-Flash V7.00: Target programmed and verified successfully"))
				{
					progressBar1.Value = 50;
					((TextBoxBase)textBox1).AppendText(result + "\r\n");
					RealAction("C:\\Ccs_base_test\\SWM\\burn4.bat", null);
					SWMburnTwice = 1;
				}
			}
		}
		else if (((Control)ChipType).Text.Contains("EDC") || ((Control)ChipType).Text.Contains("EDD"))
		{
			if (result.Contains("HXS320F280025C_EDC"))
			{
				result = result.Replace("HXS320F280025C_EDC", "F280025EDC");
			}
			if (result.Contains("HXS320F280025C_EDD"))
			{
				result = result.Replace("HXS320F280025C_EDD", "F280025EDD");
			}
			if (result.Contains("HXS320F280025C_EDD"))
			{
				result = result.Replace("HXS320F280025C_EDD", "F280025EDD");
			}
			if (!result.Contains("return_valu=") && !result.Contains("wrote") && !result.Contains("haawkingC.log") && !result.Contains("haawkingD.log") && !result.Contains("haawkingEDD_DAP.log") && !result.Contains("haawkingEDD_XDS.log"))
			{
				((TextBoxBase)textBox1).AppendText(result + "\r\n");
			}
			if (result.Contains("return_valu="))
			{
				progressBar1.Value = 100;
				ProgressValue = 100;
				watch.Stop();
				result = result.Trim();
				CheckSum = result.Substring(result.Length - 4, 4);
			}
			else if (result.Contains("Flash Bank0 Sector 0 to 127 have been erased"))
			{
				progressBar1.Value = 45;
				ProgressValue = 45;
			}
			else if (result.Contains("Flash Bank0 Sector 0/127 Loading"))
			{
				progressBar1.Value = 55;
				ProgressValue = 55;
			}
			else if (result.Contains("Flash Bank0 Sector 0/127 Verify Succeed"))
			{
				progressBar1.Value = 70;
				ProgressValue = 70;
			}
			else if (result.Contains("dumped"))
			{
				HxsTryCnt = 0;
				progressBar1.Value = 100;
				ProgressValue = 100;
			}
			else if (HxsCnt++ >= 10)
			{
				HxsCnt = 0;
				if (progressBar1.Value < 100)
				{
					ToolStripProgressBar val = progressBar1;
					int value = val.Value;
					val.Value = value + 1;
				}
				if (ProgressValue < 100)
				{
					ProgressValue++;
				}
			}
			Console.WriteLine(result + "            P:" + progressBar1.Value);
		}
		else if (((Control)ChipType).Text.Contains("HXS"))
		{
			if (result.Contains("return_valu="))
			{
				progressBar1.Value = 100;
				ProgressValue = 100;
				watch.Stop();
				result = result.Trim();
				CheckSum = result.Substring(result.Length - 4, 4);
			}
			if (!result.Contains("haawking.log") && !result.Contains("haawking027H.log"))
			{
				((TextBoxBase)textBox1).AppendText(result + "\r\n");
			}
			if (result.Contains("Flash Sector 0/127 Loading..."))
			{
				progressBar1.Value = 45;
				ProgressValue = 45;
			}
			else if (result.Contains("Sector 0/127 Verify Succeed"))
			{
				progressBar1.Value = 55;
				ProgressValue = 55;
			}
			else if (result.Contains("Flash Sector 127/127 Loading..."))
			{
				progressBar1.Value = 60;
				ProgressValue = 60;
			}
			else if (result.Contains("Sector 127/127 Verify Succeed"))
			{
				progressBar1.Value = 70;
				ProgressValue = 70;
			}
			else if (HxsCnt++ >= 10)
			{
				HxsCnt = 0;
				if (progressBar1.Value < 100)
				{
					ToolStripProgressBar val2 = progressBar1;
					int value = val2.Value;
					val2.Value = value + 1;
					ProgressValue++;
				}
			}
			Console.WriteLine(result + "            P:" + progressBar1.Value);
		}
		else if (((Control)ChipType).Text.Contains("FS9236AS"))
		{
			if (result != null && result.Trim().Length > 0)
			{
				((TextBoxBase)textBox1).AppendText(result + "\r\n");
			}
		}
		else if (((Control)ChipType).Text.Contains("FU") || ((Control)ChipType).Text.Contains("FR") || ((Control)ChipType).Text.Contains("WM"))
		{
			string text = null;
			if (!Fu6562IsReadAction && result.Contains("task has finished, return value is"))
			{
				ushort result2 = 0;
				ushort.TryParse(result.Split(new char[1] { ' ' })[^2], out result2);
				if (CheckSumFU == result2)
				{
					if (Settings.Default.LanguageType == 0)
					{
						text = "烧录已完成,烧录校验码:0x" + result2.ToString("X4");
						((TextBoxBase)textBox1).AppendText(text + "\r\n");
					}
					else
					{
						text = "Burning completed, burning check code:0x" + result2.ToString("X4");
						((TextBoxBase)textBox1).AppendText(text + "\r\n");
					}
				}
				else if (Settings.Default.LanguageType == 0)
				{
					text = "烧录失败!!!";
					((TextBoxBase)textBox1).AppendText(text + "\r\n");
				}
				else
				{
					text = "Burning failure!!!";
					((TextBoxBase)textBox1).AppendText(text + "\r\n");
				}
			}
			else if (!Fu6562IsReadAction && result.Contains("act success. Read:"))
			{
				ushort result3 = 0;
				string s = result.Split(new char[1] { ':' })[^1].Trim(new char[1] { '.' });
				ushort.TryParse(s, out result3);
				progressBar1.Value = 100;
				ProgressValue = 100;
				watch.Stop();
				if (CheckSumFU == result3)
				{
					BurnOkFlag = true;
					if (Settings.Default.LanguageType == 0)
					{
						text = "芯片烧录完成，芯片校验成功,读取校验码: 0x" + result3.ToString("X4");
						((TextBoxBase)textBox1).AppendText(text + "\r\n");
						Console.WriteLine("FU代码结束时间：{0}(毫秒)", watch.ElapsedMilliseconds);
						((TextBoxBase)textBox1).AppendText("烧录耗时：" + (double)watch.ElapsedMilliseconds / 1000.0 + "(秒)\r\n");
					}
					else
					{
						text = "Burning completed,Chip check success, read the check code:0x" + result3.ToString("X4");
						((TextBoxBase)textBox1).AppendText(text + "\r\n");
						Console.WriteLine("FU代码结束时间：{0}(毫秒)", watch.ElapsedMilliseconds);
						((TextBoxBase)textBox1).AppendText("Burning time：" + (double)watch.ElapsedMilliseconds / 1000.0 + "(S)\r\n");
					}
					MessageBox.Show(((Control)ChipType).Text + "\r\n" + text, "Success", (MessageBoxButtons)0, (MessageBoxIcon)64);
					progressBar1.Value = 0;
					ProgressValue = 0;
				}
				else
				{
					if (Settings.Default.LanguageType == 0)
					{
						text = "芯片校验失败!!!";
						((TextBoxBase)textBox1).AppendText(text + "\r\n");
						Console.WriteLine("FU代码结束时间：{0}(毫秒)", watch.ElapsedMilliseconds);
						((TextBoxBase)textBox1).AppendText("烧录耗时：" + (double)watch.ElapsedMilliseconds / 1000.0 + "(秒)\r\n");
					}
					else
					{
						text = "Chip check failure!!!";
						((TextBoxBase)textBox1).AppendText("Chip check failure!!!\r\n");
						Console.WriteLine("FU代码结束时间：{0}(毫秒)", watch.ElapsedMilliseconds);
						((TextBoxBase)textBox1).AppendText("Burning time：" + (double)watch.ElapsedMilliseconds / 1000.0 + "(S)\r\n");
					}
					MessageBox.Show(((Control)ChipType).Text + "\r\n" + text, "Fail", (MessageBoxButtons)0, (MessageBoxIcon)16);
					progressBar1.Value = 0;
					ProgressValue = 0;
				}
			}
			else
			{
				((TextBoxBase)textBox1).AppendText(result + "\r\n");
			}
		}
		else if (((Control)ChipType).Text.Contains("Rx23T5"))
		{
			if (result == "Erasing done.")
			{
				Rx23T5BurnFlag |= 1;
			}
			if (result == "O.K.")
			{
				Rx23T5BurnFlag |= 2;
			}
			if (result == "Reading 131072 bytes from addr 0xFFFE0000 into file...O.K.")
			{
				Rx23T5BurnFlag |= 4;
			}
			if (result.Contains("Script processing completed."))
			{
			}
			if (!result.Contains("JFlash.exe") && !result.Contains("Downloading file") && !result.Contains("Opening binary file for writing") && !result.Contains("Ongoing debug mode already disabled"))
			{
				((TextBoxBase)textBox1).AppendText(result + "\r\n");
			}
			if (Rx23T5BurnFlag == 7)
			{
				if (File.Exists("C:\\Ccs_base_test\\jlinkburn\\R5F23T5_Chip.bin"))
				{
					uint[] array = new uint[2];
					array = Rx_ComputeBinChecksum("C:\\Ccs_base_test\\jlinkburn\\R5F23T5_Chip.bin", "Rx23T5");
					File.Delete("C:\\Ccs_base_test\\jlinkburn\\R5F23T5_Chip.bin");
					if (array[0] == EZCUBE2.Instance.filecksum[0] + EZCUBE2.Instance.filecksum[1])
					{
						string text2 = BurnSuccessText + "\r\nCodeFlash cksum: 0x" + (array[0] - array[1]).ToString("X8") + "\r\nDataFlash cksum: 0x" + array[1].ToString("X4") + "\r\nDevice Checksum: 0x" + array[0].ToString("X8") + "\r\n";
						((TextBoxBase)textBox1).AppendText(text2);
						String_RFP_checksum = text2;
					}
					else
					{
						string text3 = BurnFailText + "\r\nCodeFlash cksum: 0x" + (array[0] - array[1]).ToString("X8") + "\r\nDataFlash cksum: 0x" + array[1].ToString("X4") + "\r\nDevice Checksum: 0x" + array[0].ToString("X8") + "\r\n";
						((TextBoxBase)textBox1).AppendText(text3);
						String_RFP_checksum = text3;
					}
					progressBar1.Value = 100;
					ProgressValue = 100;
					watch.Stop();
					Console.WriteLine("JLINK代码结束时间：{0}(毫秒)", watch.ElapsedMilliseconds);
					((TextBoxBase)textBox1).AppendText("烧录耗时：" + (double)watch.ElapsedMilliseconds / 1000.0 + "(秒)\r\n");
					MessageBox.Show(((Control)ChipType).Text + "\r\n" + String_RFP_checksum, "Success", (MessageBoxButtons)0, (MessageBoxIcon)64);
					String_RFP_checksum = "";
					progressBar1.Value = 0;
				}
			}
			else if (result.Contains("Script processing completed."))
			{
				((TextBoxBase)textBox1).AppendText(BurnFailText + "\r\n");
				String_RFP_checksum = BurnFailText + "\r\n";
				MessageBox.Show(((Control)ChipType).Text + "\r\n" + String_RFP_checksum, "Fail", (MessageBoxButtons)0, (MessageBoxIcon)16);
				String_RFP_checksum = "";
				progressBar1.Value = 0;
			}
		}
		else if (((Control)ChipType).Text.Contains("STM32"))
		{
			if (STM32FileCheckSumFlag)
			{
				if (result.Contains("file checksum"))
				{
					string[] array2 = result.Split(new char[1] { ':' });
					STM32FileCheckSum = array2[2];
					((TextBoxBase)textBox1).AppendText(CheckSumText + STM32FileCheckSum + "\r\n");
					for (int i = 0; i < 60; i++)
					{
						((TextBoxBase)textBox1).AppendText("-");
					}
					((TextBoxBase)textBox1).AppendText("\r\n");
					((TextBoxBase)textBox1).ScrollToCaret();
				}
			}
			else
			{
				if (result.Contains("Interface") || result.Contains("CLI") || result.Contains("File :") || result.Contains("北") || result.Contains("圹"))
				{
					return;
				}
				if (result.Contains("Unable") || result.Contains("No "))
				{
					progressBar1.Value = 0;
					ProgressValue = 0;
					Stm32BurnIndex = 0;
					MessageBox.Show(CheckLineText, CheckLineText, (MessageBoxButtons)0, (MessageBoxIcon)64);
					((TextBoxBase)textBox1).AppendText(result + "\r\n");
					((TextBoxBase)textBox1).AppendText(CheckLineText + "\r\n");
					return;
				}
				((TextBoxBase)textBox1).AppendText(result + "\r\n");
				if (result.Contains("Programmed memory Checksum:"))
				{
					Stm32BurnIndex = 0;
					progressBar1.Value = 100;
					ProgressValue = 100;
					watch.Stop();
					Console.WriteLine("STM32代码结束时间：{0}(毫秒)", watch.ElapsedMilliseconds);
					((TextBoxBase)textBox1).AppendText("烧录耗时：" + (double)watch.ElapsedMilliseconds / 1000.0 + "(秒)\r\n");
					for (int j = 0; j < 60; j++)
					{
						((TextBoxBase)textBox1).AppendText("-");
					}
					((TextBoxBase)textBox1).AppendText("\r\n");
					((TextBoxBase)textBox1).ScrollToCaret();
					string[] array3 = result.Split(new char[1] { ':' });
					CheckSum = array3[1] + " ";
					if (STM32FileCheckSum == CheckSum)
					{
						MessageBox.Show("STM32" + BurnSuccessText + "\r\n" + CheckSum, BurnSuccessText, (MessageBoxButtons)0, (MessageBoxIcon)64);
					}
					else
					{
						MessageBox.Show("STM32" + CheckSumFailText + "\r\n" + CheckSum, CheckSumFailText, (MessageBoxButtons)0, (MessageBoxIcon)16);
					}
				}
			}
		}
		else if (((Control)ChipType).Text.Contains("BAT32G137GH") || ((Control)ChipType).Text.Contains("BAT32G135"))
		{
			if (result.Contains("Cannot connect to target"))
			{
				Connect_Error = true;
			}
			if (result.Contains("readback.hex"))
			{
				checksum = 0u;
				byte[] array4 = File.ReadAllBytes(binFilePath);
				if (Read_enable && array4.Length >= 130557)
				{
					array4[130557] = byte.MaxValue;
					Read_enable = false;
				}
				byte b = CalcChecksum8(array4);
				ushort num = CalcChecksum16(array4);
				checksum = num;
				MessageBox.Show("checkSum:0x" + checksum.ToString("X8"), "success");
				((TextBoxBase)textBox1).AppendText("checkSum:0x" + checksum.ToString("X8") + "\r\n");
				((TextBoxBase)textBox1).AppendText("读取成功\r\n");
			}
			if (result.Contains("O.K.") && !result.Contains("Connecting"))
			{
				progressBar1.Value = 60;
			}
			if (result.Contains("O.K.") && !result.Contains("Connecting") && !result.Contains("Reading"))
			{
				if (Settings.Default.LanguageType == 0)
				{
					MessageBox.Show("烧录成功！", "成功");
				}
				else
				{
					MessageBox.Show("Burning successful！", "success");
				}
			}
			if (!result.Contains("Script processing completed."))
			{
				return;
			}
			progressBar1.Value = 100;
			if (Connect_Error)
			{
				if (Settings.Default.LanguageType == 0)
				{
					MessageBox.Show("连接芯片失败，请检查接线");
				}
				else
				{
					MessageBox.Show("Failed to connect to the chip. Please check the wiring.");
				}
			}
			Connect_Error = false;
		}
		else if (((Control)ChipType).Text.Contains("LKS32MC07"))
		{
			if (result.Contains("Cannot connect to target"))
			{
				Connect_Error = true;
				((TextBoxBase)textBox1).AppendText("Error:Cannot connect to target\r\n");
			}
			if (result.Contains("O.K.") && !result.Contains("Connecting") && progressBar1.Value < 60)
			{
				progressBar1.Value = 60;
			}
		}
		else if (WindowsIs64BitFlag)
		{
			if (result.Contains("fatal: IcePick_C_0: Error connecting to the target: (Error -2131 @ 0x0)") || result.Contains("fatal: IcePick_C_0: Error connecting to the target: (Error - 260 @ 0x0)"))
			{
				((TextBoxBase)textBox1).AppendText("Use the two-wire burning mode");
				if (Error4pinFlag == -1)
				{
					Error4pinFlag = 1;
					return;
				}
				if (Error4pinFlag == -2)
				{
					Error4pinFlag = 2;
					return;
				}
				if (Error4pinFlag == -3)
				{
					Error4pinFlag = 3;
					return;
				}
			}
			if (result.Contains("Calculating"))
			{
				progressBar1.Value = 70;
				CheckSumDisFlag = true;
			}
			else if (CheckSumDisFlag)
			{
				CanWriteFlag = false;
				if (result.Contains("Flash"))
				{
					CheckSum = result.Substring(result.Length - 22, 22);
					progressBar1.Value = 85;
				}
				((TextBoxBase)textBox1).AppendText(result + "\r\n");
				if (result.Contains("completed") || result.Contains("OTP ECC Checksum"))
				{
					progressBar1.Value = 100;
					if (ReadDspFlag == 1)
					{
						ReadDspFlag = 2;
						Task task = new Task(() =>
						{
							Thread.Sleep(1000);
						});
						task.Start();
						task.Wait();
						for (int num2 = 0; num2 < 60; num2++)
						{
							((TextBoxBase)textBox1).AppendText("-");
						}
						((TextBoxBase)textBox1).AppendText("\r\n");
						((TextBoxBase)textBox1).ScrollToCaret();
						MessageBox.Show("DSP" + ReadSuccessText + "\r\n" + CheckSum, ReadSuccessText, (MessageBoxButtons)0, (MessageBoxIcon)64);
						progressBar1.Value = 0;
					}
				}
				if (result.Contains("Success"))
				{
					CheckSumDisFlag = false;
					DspBurnIndex = 0;
					progressBar1.Value = 100;
					watch.Stop();
					Console.WriteLine("DSP代码结束时间：{0}(毫秒)", watch.ElapsedMilliseconds);
					((TextBoxBase)textBox1).AppendText("烧录耗时：" + (double)watch.ElapsedMilliseconds / 1000.0 + "(秒)\r\n");
					for (int num3 = 0; num3 < 60; num3++)
					{
						((TextBoxBase)textBox1).AppendText("-");
					}
					((TextBoxBase)textBox1).AppendText("\r\n");
					((TextBoxBase)textBox1).ScrollToCaret();
					MessageBox.Show("DSP" + BurnSuccessText + "\r\n" + CheckSum, BurnSuccessText, (MessageBoxButtons)0, (MessageBoxIcon)64);
					progressBar1.Value = 0;
				}
			}
			else
			{
				CheckSumDisFlag = false;
				if (!CanWriteFlag && (result.Contains("Parsing") || result.Contains("Initializing") || result.Contains("Mapping") || result.Contains("Building") || result.Contains("Executing")) && progressBar1.Value < 30)
				{
					ToolStripProgressBar val3 = progressBar1;
					val3.Value += 1;
				}
				if (result.Contains("Connecting..."))
				{
					DspBurnIndex = 1;
					if (progressBar1.Value < 80)
					{
						ToolStripProgressBar val4 = progressBar1;
						val4.Value += 5;
					}
					CanWriteFlag = true;
				}
				if (CanWriteFlag && !result.Contains("info"))
				{
					if (result.Contains("DSLite"))
					{
						if (progressBar1.Value < 80)
						{
							ToolStripProgressBar val5 = progressBar1;
							val5.Value += 5;
						}
					}
					else if (result.Contains("Loading"))
					{
						if (progressBar1.Value < 80)
						{
							ToolStripProgressBar val6 = progressBar1;
							val6.Value += 10;
						}
						DspBurnIndex = 2;
						((TextBoxBase)textBox1).AppendText("Loading\r\n");
					}
					else if (result.Contains("Verifying"))
					{
						DspBurnIndex = 3;
						progressBar1.Value = 90;
						((TextBoxBase)textBox1).AppendText("Verifying\r\n");
					}
					else
					{
						((TextBoxBase)textBox1).AppendText(result + "\r\n");
						if (result.Contains("Success"))
						{
							DspBurnIndex = 0;
							progressBar1.Value = 100;
							watch.Stop();
							Console.WriteLine("DSP代码结束时间：{0}(毫秒)", watch.ElapsedMilliseconds);
							((TextBoxBase)textBox1).AppendText("烧录耗时：" + (double)watch.ElapsedMilliseconds / 1000.0 + "(秒)\r\n");
							for (int num4 = 0; num4 < 60; num4++)
							{
								((TextBoxBase)textBox1).AppendText("-");
							}
							((TextBoxBase)textBox1).AppendText("\r\n");
							((TextBoxBase)textBox1).ScrollToCaret();
							MessageBox.Show("DSP" + BurnSuccessText + "\r\n" + CheckSum, BurnSuccessText, (MessageBoxButtons)0, (MessageBoxIcon)64);
							progressBar1.Value = 0;
						}
						else if (result.Contains("Erasing Sector") && progressBar1.Value < 80)
						{
							ToolStripProgressBar val7 = progressBar1;
							val7.Value += 5;
						}
					}
				}
			}
			if ((result.Contains("error") || result.Contains("Failed")) && !result.Contains("_error_"))
			{
				DspBurnIndex = 0;
				progressBar1.Value = 0;
				MessageBox.Show(CheckLineText, CheckLineText, (MessageBoxButtons)0, (MessageBoxIcon)16);
			}
		}
		else if (result.Contains("Error"))
		{
			progressBar1.Value = 0;
			((TextBoxBase)textBox1).AppendText(result + "\r\n");
			MessageBox.Show(CheckLineText, CheckLineText, (MessageBoxButtons)0, (MessageBoxIcon)64);
		}
		else
		{
			if (result.Contains("uniflash.bat"))
			{
				return;
			}
			if (result.Contains("Total Time"))
			{
				progressBar1.Value = 0;
				if (DspBurnOKFlag)
				{
					((TextBoxBase)textBox1).AppendText(result + "\r\n");
					progressBar1.Value = 0;
					watch.Stop();
					Console.WriteLine("DSP代码结束时间：{0}(毫秒)", watch.ElapsedMilliseconds);
					((TextBoxBase)textBox1).AppendText("烧录耗时：" + (double)watch.ElapsedMilliseconds / 1000.0 + "(秒)\r\n");
					for (int num5 = 0; num5 < 60; num5++)
					{
						((TextBoxBase)textBox1).AppendText("-");
					}
					((TextBoxBase)textBox1).AppendText("\r\n");
					((TextBoxBase)textBox1).ScrollToCaret();
					MessageBox.Show("DSP" + BurnSuccessText + "\r\n" + CheckSum, BurnSuccessText, (MessageBoxButtons)0, (MessageBoxIcon)64);
				}
				CheckSum = null;
				DspBurnOKFlag = false;
			}
			else
			{
				if (result.Contains("Checksum calculation completed"))
				{
					return;
				}
				if (result.Contains("Flash Checksum:"))
				{
					string text4 = result.Substring(result.Length - 4, 4);
					CheckSum = "Checksum:0x" + text4.ToUpper();
					progressBar1.Value = 100;
					((TextBoxBase)textBox1).AppendText(result + "\r\n");
					return;
				}
				if (result.Contains("Finish Loading"))
				{
					progressBar1.Value = 90;
					((TextBoxBase)textBox1).AppendText(result + "\r\n");
					return;
				}
				if (result.Contains("Loading Program"))
				{
					progressBar1.Value = 30;
					((TextBoxBase)textBox1).AppendText("Loading...\r\n");
					return;
				}
				if (result.Contains("Verifying program"))
				{
					((TextBoxBase)textBox1).AppendText("Verifying...\r\n");
					return;
				}
				if (progressBar1.Value < 90)
				{
					ToolStripProgressBar val8 = progressBar1;
					val8.Value += 5;
				}
				((TextBoxBase)textBox1).AppendText(result + "\r\n");
			}
		}
	}

	public static byte CalcChecksum8(byte[] data)
	{
		int num = 0;
		foreach (byte b in data)
		{
			num += b;
		}
		return (byte)(num & 0xFF);
	}

	public static ushort CalcChecksum16(byte[] flashData)
	{
		byte b = 0;
		byte b2 = 0;
		uint num = 65535u;
		uint num2 = 4129u;
		uint num3 = 0u;
		uint num4 = 0u;
		for (int i = 0; i < 128; i++)
		{
			for (num4 = 0u; num4 < 1024; num4++)
			{
				int num5 = i * 1024 + (int)num4;
				if (num5 >= flashData.Length)
				{
					break;
				}
				byte b3 = flashData[num5];
				for (num3 = 0u; num3 < 8; num3++)
				{
					b = (((num & 0x8000) != 0) ? ((byte)1) : ((byte)0));
					b2 = (((b3 & 0x80) != 0) ? ((byte)1) : ((byte)0));
					num = ((b == b2) ? (num << 1) : ((num << 1) ^ num2));
					b3 <<= 1;
				}
			}
		}
		return (ushort)num;
	}

	public static uint CalculateBat32Checksum(string binPath, out uint storedChecksum)
	{
		storedChecksum = 0u;
		byte[] array = File.ReadAllBytes(binPath);
		if (array.Length != 32768)
		{
			throw new InvalidDataException("固件长度必须是 32KB (0x8000)");
		}
		uint num = 0u;
		int num2 = 32764;
		for (int i = 0; i < num2; i += 4)
		{
			uint num3 = BitConverter.ToUInt32(array, i);
			num += num3;
		}
		storedChecksum = BitConverter.ToUInt32(array, 32764);
		return num;
	}

	private void ReadErrOutputAction(string result)
	{
		if (((Control)ChipType).Text.Contains("SC"))
		{
			((TextBoxBase)textBox1).AppendText(result + "\r\n");
			progressBar1.Value = 0;
			ProgressValue = 0;
		}
		else if (((Control)ChipType).Text.Contains("HXS") || ((Control)ChipType).Text.Contains("EDC") || ((Control)ChipType).Text.Contains("EDD"))
		{
			if ((result.Contains("Error: failed erasing sectors") || result.Contains("CMD_POWER failed") || result.Contains("HAAWKING-LINK") || result.Contains("unable to open")) && HxsTryCnt == 0)
			{
				HxsTryCnt = 1;
			}
			if (result.Contains("HXS320F280025C"))
			{
				result = result.Replace("HXS320F280025C", "F280025EDC");
			}
			Console.WriteLine("XXX " + result);
			if (result.Contains("dumped"))
			{
				progressBar1.Value = 90;
				ProgressValue = 90;
			}
			if (!result.Contains("wrote "))
			{
				((TextBoxBase)textBox1).AppendText(result + "\r\n");
			}
		}
	}

	private void DelectDspFile()
	{
		try
		{
			GC.Collect();
			GC.WaitForPendingFinalizers();
			Thread.Sleep(1000);
			if (File.Exists("C:\\Ccs_base_test\\fuburn\\test.bin"))
			{
				AbsoluteFile absoluteFile = new AbsoluteFile();
				absoluteFile.DeleteErrorEvent += Dfile_DeleteErrorEvent;
				absoluteFile.FinishDeleteFileEvent += Dfile_FinishDeleteFileEvent;
				dfileThread = new Thread(absoluteFile.DoAbsoluteDeleteFile);
				dfileThread.IsBackground = true;
				dfileThread.Start("C:\\Ccs_base_test\\fuburn\\test.bin");
			}
			if (File.Exists("c:\\Ccs_base_test\\1.bat"))
			{
				AbsoluteFile absoluteFile2 = new AbsoluteFile();
				absoluteFile2.DeleteErrorEvent += Dfile_DeleteErrorEvent;
				absoluteFile2.FinishDeleteFileEvent += Dfile_FinishDeleteFileEvent;
				dfileThread = new Thread(absoluteFile2.DoAbsoluteDeleteFile);
				dfileThread.IsBackground = true;
				dfileThread.Start("c:\\Ccs_base_test\\1.bat");
			}
			string text = "c:\\Ccs_base_test\\generate.bin";
			if (File.Exists(text))
			{
				AbsoluteFile absoluteFile3 = new AbsoluteFile();
				absoluteFile3.DeleteErrorEvent += Dfile_DeleteErrorEvent;
				absoluteFile3.FinishDeleteFileEvent += Dfile_FinishDeleteFileEvent;
				dfileThread = new Thread(absoluteFile3.DoAbsoluteDeleteFile);
				dfileThread.IsBackground = true;
				dfileThread.Start(text);
			}
			if (File.Exists("C:\\Ccs_base_test\\openocd\\bin\\read_chip.bin"))
			{
				AbsoluteFile absoluteFile4 = new AbsoluteFile();
				absoluteFile4.DeleteErrorEvent += Dfile_DeleteErrorEvent;
				absoluteFile4.FinishDeleteFileEvent += Dfile_FinishDeleteFileEvent;
				dfileThread = new Thread(absoluteFile4.DoAbsoluteDeleteFile);
				dfileThread.IsBackground = true;
				dfileThread.Start("C:\\Ccs_base_test\\openocd\\bin\\read_chip.bin");
			}
			if (File.Exists("c:\\Ccs_base_test\\test.bin"))
			{
				AbsoluteFile absoluteFile5 = new AbsoluteFile();
				absoluteFile5.DeleteErrorEvent += Dfile_DeleteErrorEvent;
				absoluteFile5.FinishDeleteFileEvent += Dfile_FinishDeleteFileEvent;
				dfileThread = new Thread(absoluteFile5.DoAbsoluteDeleteFile);
				dfileThread.IsBackground = true;
				dfileThread.Start("c:\\Ccs_base_test\\test.bin");
			}
			if (File.Exists("c:\\Ccs_base_test\\test.hex"))
			{
				AbsoluteFile absoluteFile6 = new AbsoluteFile();
				absoluteFile6.DeleteErrorEvent += Dfile_DeleteErrorEvent;
				absoluteFile6.FinishDeleteFileEvent += Dfile_FinishDeleteFileEvent;
				dfileThread = new Thread(absoluteFile6.DoAbsoluteDeleteFile);
				dfileThread.IsBackground = true;
				dfileThread.Start("c:\\Ccs_base_test\\test.hex");
			}
			if (File.Exists(Environment.CurrentDirectory + "\\test_ee.hex"))
			{
				AbsoluteFile absoluteFile7 = new AbsoluteFile();
				absoluteFile7.DeleteErrorEvent += Dfile_DeleteErrorEvent;
				absoluteFile7.FinishDeleteFileEvent += Dfile_FinishDeleteFileEvent;
				dfileThread = new Thread(absoluteFile7.DoAbsoluteDeleteFile);
				dfileThread.IsBackground = true;
				dfileThread.Start(Environment.CurrentDirectory + "\\test_ee.hex");
			}
		}
		catch (Exception ex)
		{
			((TextBoxBase)textBox1).AppendText("DelectDspFile:" + ex.Message + "\r\n");
		}
	}

	private void CmdProcess_Exited(object sender, EventArgs e)
	{
		((Control)this).Invoke((Delegate)ExitStdOutput, new object[1]);
		if (Error4pinFlag == 1)
		{
			Error4pinFlag = 0;
			if (ReadDspFlag != 0)
			{
				string startFileName = "c:\\Ccs_base_test\\DebugServer\\bin\\DSLite.exe";
				string text = "C:\\Ccs_base_test\\2f280025.ccxml";
				string text2 = "c:\\Ccs_base_test\\generate.bin";
				RealAction(startFileName, "flash -c " + text + " -l " + text2 + " -u -a CalculateChecksum");
			}
			else
			{
				string startFileName2 = "c:\\Ccs_base_test\\DebugServer\\bin\\DSLite.exe";
				string text3 = "C:\\Ccs_base_test\\2f280025.ccxml";
				string text4 = "c:\\Ccs_base_test\\c";
				RealAction(startFileName2, "flash -c " + text3 + " -l " + text4 + " -e -v -f -u c:\\Ccs_base_test\\test.hex -a CalculateChecksum");
			}
		}
		else if (Error4pinFlag == 2)
		{
			Error4pinFlag = 0;
			if (ReadDspFlag != 0)
			{
				string startFileName3 = "c:\\Ccs_base_test\\ccs_base\\DebugServer\\bin\\DSLite.exe";
				string text5 = "C:\\Ccs_base_test\\2f2800135.ccxml";
				string text6 = "c:\\Ccs_base_test\\generate.bin";
				RealAction(startFileName3, "flash -c " + text5 + " -l " + text6 + " -u -a CalculateChecksum");
			}
			else
			{
				string startFileName4 = "c:\\Ccs_base_test\\ccs_base\\DebugServer\\bin\\DSLite.exe";
				string text7 = "C:\\Ccs_base_test\\2f2800135.ccxml";
				string text8 = "c:\\Ccs_base_test\\generate.bin";
				RealAction(startFileName4, "flash -c " + text7 + " -l " + text8 + " -e -v -f -u c:\\Ccs_base_test\\test.hex -a CalculateChecksum");
			}
		}
		else if (Error4pinFlag == 3)
		{
			Error4pinFlag = 0;
			if (ReadDspFlag != 0)
			{
				string startFileName5 = "c:\\Ccs_base_test\\ccs_base\\DebugServer\\bin\\DSLite.exe";
				string text9 = "C:\\Ccs_base_test\\2f2800137.ccxml";
				string text10 = "c:\\Ccs_base_test\\generate.bin";
				RealAction(startFileName5, "flash -c " + text9 + " -l " + text10 + " -u -a CalculateChecksum");
			}
			else
			{
				string startFileName6 = "c:\\Ccs_base_test\\ccs_base\\DebugServer\\bin\\DSLite.exe";
				string text11 = "C:\\Ccs_base_test\\2f2800137.ccxml";
				string text12 = "c:\\Ccs_base_test\\generate.bin";
				RealAction(startFileName6, "flash -c " + text11 + " -l " + text12 + " -e -v -f -u c:\\Ccs_base_test\\test.hex -a CalculateChecksum");
			}
		}
		else if (HxsTryCnt == 1)
		{
			HxsTryCnt = 2;
			try
			{
				Process process = new Process();
				process.StartInfo.FileName = "taskkill.exe";
				process.StartInfo.Arguments = "/f /t /im openocd.exe";
				process.StartInfo.WindowStyle = ProcessWindowStyle.Hidden;
				process.Start();
				process.WaitForExit();
				process.Close();
			}
			catch
			{
			}
			Thread.Sleep(800);
			RealAction("c:\\Ccs_base_test\\2.bat", null);
		}
		else
		{
			DelectDspFile();
			DspBurnIndex = 0;
			DspBurnOKFlag = true;
		}
		ReadDspFlag = 0;
		if (sender is Process process2)
		{
			process2.OutputDataReceived -= p_OutputDataReceived;
			process2.ErrorDataReceived -= p_ErrorDataReceived;
			process2.Exited -= CmdProcess_Exited;
			if (_burnProc == process2)
			{
				_burnProc = null;
			}
			try
			{
				process2.Dispose();
			}
			catch
			{
			}
		}
	}

	public static string[] MulGetHardwareInfo(HardwareEnum hardType, string propKey, string DeviceName, ref bool SetupFlag)
	{
		//IL_001f: Unknown result type (might be due to invalid IL or missing references)
		//IL_0025: Expected Obj, but got Unknown
		List<string> list = new List<string>();
		try
		{
			ManagementObjectSearcher val = new ManagementObjectSearcher("select * from " + hardType);
			try
			{
				ManagementObjectCollection val2 = val.Get();
				ManagementObjectEnumerator enumerator = val2.GetEnumerator();
				try
				{
					while (enumerator.MoveNext())
					{
						ManagementBaseObject current = enumerator.Current;
						if (current.Properties[propKey].Value != null && current.Properties[propKey].Value.ToString().Contains(DeviceName))
						{
							list.Add(current.Properties[propKey].Value.ToString());
							if (current.Properties["Status"].Value.ToString().Contains("Error"))
							{
								SetupFlag = true;
							}
							else
							{
								SetupFlag = false;
							}
						}
					}
				}
				finally
				{
					((IDisposable)enumerator)?.Dispose();
				}
				((Component)(object)val).Dispose();
			}
			finally
			{
				((IDisposable)val)?.Dispose();
			}
			return list.ToArray();
		}
		catch
		{
			return null;
		}
		finally
		{
			list = null;
		}
	}

	public bool FindDevices(string DeviceName)
	{
		string[] array = MulGetHardwareInfo(HardwareEnum.Win32_PnPEntity, "DeviceID", DeviceName, ref SetupFlag);
		if (array == null)
		{
			return false;
		}
		if (array.Length >= 1)
		{
			return true;
		}
		return false;
	}

	public void SetCheck(SkinRadioButton SkRadioButton, bool CheckFlag)
	{
		if (((Control)this).InvokeRequired)
		{
			while (!((Control)SkRadioButton).IsHandleCreated)
			{
				if (((Control)SkRadioButton).Disposing || ((Control)SkRadioButton).IsDisposed)
				{
					return;
				}
			}
			SetCheckCallback setCheckCallback = SetCheck;
			((Control)SkRadioButton).Invoke((Delegate)setCheckCallback, new object[2] { SkRadioButton, CheckFlag });
			return;
		}
		((RadioButton)SkRadioButton).Checked = CheckFlag;
		if (McuTypeIndex == 1)
		{
			if (Settings.Default.LanguageType == 0)
			{
				((ToolStripItem)toolStripStatusLabel1).Text = (((RadioButton)skinRadioButton1).Checked ? "ST烧录器：已连接" : "ST烧录器：未连接");
			}
			else
			{
				((ToolStripItem)toolStripStatusLabel1).Text = (((RadioButton)skinRadioButton1).Checked ? "STburnBox:OK" : "STburnBox:No");
			}
			((ToolStripItem)toolStripStatusLabel1).ForeColor = (((RadioButton)skinRadioButton1).Checked ? Color.Green : ((Control)this).ForeColor);
		}
		else if (McuTypeIndex == 2)
		{
			if (Settings.Default.LanguageType == 0)
			{
				if (StrburntoosName == "DAP")
				{
					((ToolStripItem)toolStripStatusLabel1).Text = (((RadioButton)skinRadioButton2).Checked ? "DAP：已连接" : "DAP：未连接");
				}
				else if (StrburntoosName == "XDS110")
				{
					((ToolStripItem)toolStripStatusLabel1).Text = (((RadioButton)skinRadioButton2).Checked ? "XDS110：已连接" : "XDS110：未连接");
				}
				else if (StrburntoosName == "XDS100v3")
				{
					((ToolStripItem)toolStripStatusLabel1).Text = (((RadioButton)skinRadioButton2).Checked ? "XDS100V3：已连接" : "XDS100V3：未连接");
				}
				else if (StrburntoosName == "DSP")
				{
					((ToolStripItem)toolStripStatusLabel1).Text = (((RadioButton)skinRadioButton2).Checked ? "XDS100V2：已连接" : "XDS100V2：未连接");
				}
			}
			else if (StrburntoosName == "DAP")
			{
				((ToolStripItem)toolStripStatusLabel1).Text = (((RadioButton)skinRadioButton2).Checked ? "DAP:OK" : "DAP:No");
			}
			else if (StrburntoosName == "XDS110")
			{
				((ToolStripItem)toolStripStatusLabel1).Text = (((RadioButton)skinRadioButton2).Checked ? "XDS110:OK" : "XDS110:No");
			}
			else if (StrburntoosName == "XDS100v3")
			{
				((ToolStripItem)toolStripStatusLabel1).Text = (((RadioButton)skinRadioButton2).Checked ? "XDS100V3:OK" : "XDS100V3:No");
			}
			else if (StrburntoosName == "DSP")
			{
				((ToolStripItem)toolStripStatusLabel1).Text = (((RadioButton)skinRadioButton2).Checked ? "XDS100V2:OK" : "XDS100V2:No");
			}
			((ToolStripItem)toolStripStatusLabel1).ForeColor = (((RadioButton)skinRadioButton2).Checked ? Color.Green : ((Control)this).ForeColor);
		}
		else if (McuTypeIndex == 3)
		{
			if (!(StrburntoosName == "MesDown"))
			{
				if (Settings.Default.LanguageType == 0)
				{
					((ToolStripItem)toolStripStatusLabel1).Text = (((RadioButton)skinRadioButton3).Checked ? "EE烧录器：已连接" : "EE烧录器：未连接");
				}
				else
				{
					((ToolStripItem)toolStripStatusLabel1).Text = (((RadioButton)skinRadioButton3).Checked ? "EEburnBox:OK" : "EEburnBox:No");
				}
			}
			((ToolStripItem)toolStripStatusLabel1).ForeColor = (((RadioButton)skinRadioButton3).Checked ? Color.Green : ((Control)this).ForeColor);
		}
		else if (McuTypeIndex == 4)
		{
			if (Settings.Default.LanguageType == 0)
			{
				((ToolStripItem)toolStripStatusLabel1).Text = (((RadioButton)skinRadioButton1).Checked ? "F烧录器:OK" : "F烧录器:No");
			}
			else
			{
				((ToolStripItem)toolStripStatusLabel1).Text = (((RadioButton)skinRadioButton1).Checked ? "Fburn :OK" : "Fburn :No");
			}
		}
		if (StrburntoosName == "JLINK")
		{
			Console.WriteLine("00000");
			if (Settings.Default.LanguageType == 0)
			{
				((ToolStripItem)toolStripStatusLabel1).Text = (((RadioButton)skinRadioButton1).Checked ? "J-Link 烧录器:OK" : "J-Link 烧录器:No");
			}
			else
			{
				((ToolStripItem)toolStripStatusLabel1).Text = (((RadioButton)skinRadioButton1).Checked ? "J-Link :OK" : "J-Link :No");
			}
			((ToolStripItem)toolStripStatusLabel1).ForeColor = (((RadioButton)skinRadioButton1).Checked ? Color.Green : ((Control)this).ForeColor);
		}
		else if (StrburntoosName == "EZ-CUBE")
		{
			if (((Control)skinRadioButton1).Text == "RL78")
			{
				if (Settings.Default.LanguageType == 0)
				{
					((ToolStripItem)toolStripStatusLabel1).Text = (((RadioButton)skinRadioButton1).Checked ? "EZCUBE烧录器:OK" : "EZCUBE烧录器:No");
				}
				else
				{
					((ToolStripItem)toolStripStatusLabel1).Text = (((RadioButton)skinRadioButton1).Checked ? "EZCUBE BurnTool:OK" : "EZCUBE BurnTool:No");
				}
			}
		}
		else if (StrburntoosName == "EZ-CUBE2")
		{
			if (((Control)skinRadioButton1).Text == "RL78" || ((Control)skinRadioButton1).Text == "RX")
			{
				if (!((RadioButton)skinRadioButton1).Checked)
				{
				}
				if (Settings.Default.LanguageType == 0)
				{
					((ToolStripItem)toolStripStatusLabel1).Text = (((RadioButton)skinRadioButton1).Checked ? "EZCUBE2烧录器:OK" : "EZCUBE2烧录器:No");
				}
				else
				{
					((ToolStripItem)toolStripStatusLabel1).Text = (((RadioButton)skinRadioButton1).Checked ? "EZCUBE2 BurnTool:OK" : "EZCUBE2 BurnTool:No");
				}
			}
		}
		else if (StrburntoosName == "EZ-CUBE3")
		{
			if (((Control)skinRadioButton1).Text == "RL78" || ((Control)skinRadioButton1).Text == "RX")
			{
				if (!((RadioButton)skinRadioButton1).Checked)
				{
				}
				if (Settings.Default.LanguageType == 0)
				{
					((ToolStripItem)toolStripStatusLabel1).Text = (((RadioButton)skinRadioButton1).Checked ? "EZCUBE3烧录器:OK" : "EZCUBE3烧录器:No");
				}
				else
				{
					((ToolStripItem)toolStripStatusLabel1).Text = (((RadioButton)skinRadioButton1).Checked ? "EZCUBE3 BurnTool:OK" : "EZCUBE3 BurnTool:No");
				}
			}
		}
		else if (StrburntoosName == "E2 Lite")
		{
			if (((Control)skinRadioButton1).Text == "RL78" || ((Control)skinRadioButton1).Text == "RX")
			{
				if (!((RadioButton)skinRadioButton1).Checked)
				{
				}
				if (Settings.Default.LanguageType == 0)
				{
					((ToolStripItem)toolStripStatusLabel1).Text = (((RadioButton)skinRadioButton1).Checked ? "E2 Lite烧录器:OK" : "E2 Lite:No");
				}
				else
				{
					((ToolStripItem)toolStripStatusLabel1).Text = (((RadioButton)skinRadioButton1).Checked ? "E2 Lite BurnTool:OK" : "E2 Lite BurnTool:No");
				}
			}
		}
		else if (StrburntoosName == "SC")
		{
			Console.WriteLine("00000");
			if (Settings.Default.LanguageType == 0)
			{
				((ToolStripItem)toolStripStatusLabel1).Text = (((RadioButton)skinRadioButton1).Checked ? "SC 烧录器:OK" : "SC 烧录器:No");
			}
			else
			{
				((ToolStripItem)toolStripStatusLabel1).Text = (((RadioButton)skinRadioButton1).Checked ? "SC :OK" : "SC :No");
			}
			((ToolStripItem)toolStripStatusLabel1).ForeColor = (((RadioButton)skinRadioButton1).Checked ? Color.Green : ((Control)this).ForeColor);
		}
		else
		{
			if (!(StrburntoosName == "MesDown"))
			{
				return;
			}
			if (McuTypeIndex == 3)
			{
				if (Settings.Default.LanguageType == 0)
				{
					((ToolStripItem)toolStripStatusLabel1).Text = (((RadioButton)skinRadioButton3).Checked ? "MesDown烧录器:OK" : "MesDown烧录器:No");
				}
				else
				{
					((ToolStripItem)toolStripStatusLabel1).Text = (((RadioButton)skinRadioButton3).Checked ? "MesDown BurnTool:OK" : "MesDown BurnTool:No");
				}
			}
			else if (McuTypeIndex == 0)
			{
				if (Settings.Default.LanguageType == 0)
				{
					((ToolStripItem)toolStripStatusLabel1).Text = (((RadioButton)skinRadioButton1).Checked ? "MesDown烧录器:OK" : "MesDown烧录器:No");
				}
				else
				{
					((ToolStripItem)toolStripStatusLabel1).Text = (((RadioButton)skinRadioButton1).Checked ? "MesDown BurnTool:OK" : "MesDown BurnTool:No");
				}
			}
		}
	}

	public void ProgressUpdate(int value)
	{
		if (((ToolStripControlHost)progressBar1).Control.InvokeRequired)
		{
			while (!((ToolStripControlHost)progressBar1).Control.IsHandleCreated)
			{
				if (((ToolStripControlHost)progressBar1).Control.Disposing || ((ToolStripItem)progressBar1).IsDisposed)
				{
					return;
				}
			}
			SetProgressCallback setProgressCallback = ProgressUpdate;
			((ToolStripControlHost)progressBar1).Control.Invoke((Delegate)setProgressCallback, new object[1] { value });
		}
		else
		{
			progressBar1.Value = value;
		}
	}

	public void Remote_ProtecUpdate(bool value)
	{
		if (((Control)Remote_Protec).InvokeRequired)
		{
			while (!((Control)Remote_Protec).IsHandleCreated)
			{
				if (((Control)Remote_Protec).Disposing || ((Control)Remote_Protec).IsDisposed)
				{
					return;
				}
			}
			SetRemoteProtecCallback setRemoteProtecCallback = Remote_ProtecUpdate;
			((Control)Remote_Protec).Invoke((Delegate)setRemoteProtecCallback, new object[1] { value });
		}
		else
		{
			((Control)Remote_Protec).Enabled = value;
		}
	}

	private static string GetComList()
	{
		//IL_0009: Unknown result type (might be due to invalid IL or missing references)
		//IL_000f: Expected Obj, but got Unknown
		string result = null;
		try
		{
			ManagementObjectSearcher val = new ManagementObjectSearcher("select * from Win32_PnPEntity");
			try
			{
				Console.WriteLine("本机串口：");
				ManagementObjectCollection val2 = val.Get();
				int num = 1;
				ManagementObjectEnumerator enumerator = val2.GetEnumerator();
				try
				{
					while (enumerator.MoveNext())
					{
						ManagementBaseObject current = enumerator.Current;
						if (current.Properties["Name"].Value != null && current.Properties["Name"].Value.ToString().Contains("(COM"))
						{
							string text = current.Properties["Name"].Value.ToString();
							if (text.Contains("Renesas Virtual UART"))
							{
								string[] array = text.Split(new char[2] { '(', ')' });
								result = array[1];
							}
							else if (text.Contains("MesDown RL78 Burn  Com Port"))
							{
								string[] array2 = text.Split(new char[2] { '(', ')' });
								result = array2[1];
							}
							Console.WriteLine(num + ":" + text);
							num++;
						}
					}
				}
				finally
				{
					((IDisposable)enumerator)?.Dispose();
				}
			}
			finally
			{
				((IDisposable)val)?.Dispose();
			}
			return result;
		}
		catch
		{
			return null;
		}
	}

	private void TFind_Elapsed(object sender, ElapsedEventArgs e)
	{
		if (CommonData.RemoteProtecEnable)
		{
			CommonData.RemoteProtecEnable = false;
			if (!((Control)Remote_Protec).Enabled)
			{
				Remote_ProtecUpdate(value: true);
			}
		}
	}

	protected override void Dispose(bool disposing)
	{
		if (disposing && components != null)
		{
			components.Dispose();
		}
		((UIForm)this).Dispose(disposing);
	}

	private void InitializeComponent()
	{
		//IL_001d: Unknown result type (might be due to invalid IL or missing references)
		//IL_0027: Expected Obj, but got Unknown
		//IL_0028: Unknown result type (might be due to invalid IL or missing references)
		//IL_0032: Expected Obj, but got Unknown
		//IL_0033: Unknown result type (might be due to invalid IL or missing references)
		//IL_003d: Expected Obj, but got Unknown
		//IL_003e: Unknown result type (might be due to invalid IL or missing references)
		//IL_0048: Expected Obj, but got Unknown
		//IL_0049: Unknown result type (might be due to invalid IL or missing references)
		//IL_0053: Expected Obj, but got Unknown
		//IL_0054: Unknown result type (might be due to invalid IL or missing references)
		//IL_005e: Expected Obj, but got Unknown
		//IL_005f: Unknown result type (might be due to invalid IL or missing references)
		//IL_0069: Expected Obj, but got Unknown
		//IL_006a: Unknown result type (might be due to invalid IL or missing references)
		//IL_0074: Expected Obj, but got Unknown
		//IL_0075: Unknown result type (might be due to invalid IL or missing references)
		//IL_007f: Expected Obj, but got Unknown
		//IL_0080: Unknown result type (might be due to invalid IL or missing references)
		//IL_008a: Expected Obj, but got Unknown
		//IL_008b: Unknown result type (might be due to invalid IL or missing references)
		//IL_0095: Expected Obj, but got Unknown
		//IL_0096: Unknown result type (might be due to invalid IL or missing references)
		//IL_00a0: Expected Obj, but got Unknown
		//IL_00a1: Unknown result type (might be due to invalid IL or missing references)
		//IL_00ab: Expected Obj, but got Unknown
		//IL_00ac: Unknown result type (might be due to invalid IL or missing references)
		//IL_00b6: Expected Obj, but got Unknown
		//IL_00b7: Unknown result type (might be due to invalid IL or missing references)
		//IL_00c1: Expected Obj, but got Unknown
		//IL_00c2: Unknown result type (might be due to invalid IL or missing references)
		//IL_00cc: Expected Obj, but got Unknown
		//IL_00cd: Unknown result type (might be due to invalid IL or missing references)
		//IL_00d7: Expected Obj, but got Unknown
		//IL_00d8: Unknown result type (might be due to invalid IL or missing references)
		//IL_00e2: Expected Obj, but got Unknown
		//IL_00e3: Unknown result type (might be due to invalid IL or missing references)
		//IL_00ed: Expected Obj, but got Unknown
		//IL_00ee: Unknown result type (might be due to invalid IL or missing references)
		//IL_00f8: Expected Obj, but got Unknown
		//IL_00f9: Unknown result type (might be due to invalid IL or missing references)
		//IL_0103: Expected Obj, but got Unknown
		//IL_0104: Unknown result type (might be due to invalid IL or missing references)
		//IL_010e: Expected Obj, but got Unknown
		//IL_010f: Unknown result type (might be due to invalid IL or missing references)
		//IL_0119: Expected Obj, but got Unknown
		//IL_011a: Unknown result type (might be due to invalid IL or missing references)
		//IL_0124: Expected Obj, but got Unknown
		//IL_02ab: Unknown result type (might be due to invalid IL or missing references)
		//IL_02b5: Expected Obj, but got Unknown
		//IL_02c3: Unknown result type (might be due to invalid IL or missing references)
		//IL_02cd: Expected Obj, but got Unknown
		//IL_0479: Unknown result type (might be due to invalid IL or missing references)
		//IL_0483: Expected Obj, but got Unknown
		//IL_05ce: Unknown result type (might be due to invalid IL or missing references)
		//IL_05d8: Expected Obj, but got Unknown
		//IL_0713: Unknown result type (might be due to invalid IL or missing references)
		//IL_071d: Expected Obj, but got Unknown
		//IL_07f3: Unknown result type (might be due to invalid IL or missing references)
		//IL_07fd: Expected Obj, but got Unknown
		//IL_0873: Unknown result type (might be due to invalid IL or missing references)
		//IL_087d: Expected Obj, but got Unknown
		//IL_09c8: Unknown result type (might be due to invalid IL or missing references)
		//IL_09d2: Expected Obj, but got Unknown
		//IL_0b10: Unknown result type (might be due to invalid IL or missing references)
		//IL_0b1a: Expected Obj, but got Unknown
		//IL_0c58: Unknown result type (might be due to invalid IL or missing references)
		//IL_0c62: Expected Obj, but got Unknown
		//IL_1297: Unknown result type (might be due to invalid IL or missing references)
		//IL_12a1: Expected Obj, but got Unknown
		//IL_13cb: Unknown result type (might be due to invalid IL or missing references)
		//IL_13d5: Expected Obj, but got Unknown
		//IL_1521: Unknown result type (might be due to invalid IL or missing references)
		//IL_152b: Expected Obj, but got Unknown
		//IL_1677: Unknown result type (might be due to invalid IL or missing references)
		//IL_1681: Expected Obj, but got Unknown
		//IL_183c: Unknown result type (might be due to invalid IL or missing references)
		//IL_1846: Expected Obj, but got Unknown
		//IL_1a54: Unknown result type (might be due to invalid IL or missing references)
		//IL_1a5e: Expected Obj, but got Unknown
		//IL_1ada: Unknown result type (might be due to invalid IL or missing references)
		//IL_1ae4: Expected Obj, but got Unknown
		//IL_1c6b: Unknown result type (might be due to invalid IL or missing references)
		//IL_1c75: Expected Obj, but got Unknown
		//IL_1c82: Unknown result type (might be due to invalid IL or missing references)
		//IL_1c8c: Expected Obj, but got Unknown
		//IL_1cd7: Unknown result type (might be due to invalid IL or missing references)
		//IL_1ce1: Expected Obj, but got Unknown
		//IL_1d10: Unknown result type (might be due to invalid IL or missing references)
		//IL_1d1a: Expected Obj, but got Unknown
		//IL_1d36: Unknown result type (might be due to invalid IL or missing references)
		//IL_1d40: Expected Obj, but got Unknown
		components = new Container();
		ComponentResourceManager componentResourceManager = new ComponentResourceManager(typeof(MainForm));
		groupBox1 = new GroupBox();
		textBox1 = new RichTextBox();
		groupBox4 = new GroupBox();
		loadFileButton = new SkinButton();
		ReadUniqueID = new SkinButton();
		BurnChip = new SkinButton();
		Remote_Protec = new SkinButton();
		CleanChip = new SkinButton();
		ReadChip = new SkinButton();
		CleanTextbox = new SkinButton();
		groupBox2 = new GroupBox();
		ChipType = new SkinComboBox();
		linkLabel1 = new LinkLabel();
		skinRadioButton1 = new SkinRadioButton();
		skinRadioButton2 = new SkinRadioButton();
		skinRadioButton3 = new SkinRadioButton();
		ProgressLabel = new ToolStripStatusLabel();
		progressBar1 = new ToolStripProgressBar();
		languageDropButton = new ToolStripDropDownButton();
		EnglishMenuItem = new ToolStripMenuItem();
		ChineseMenuItem = new ToolStripMenuItem();
		statusStrip1 = new StatusStrip();
		toolStripStatusLabel1 = new ToolStripStatusLabel();
		MecButton = new Button();
		((Control)groupBox1).SuspendLayout();
		((Control)groupBox4).SuspendLayout();
		((Control)groupBox2).SuspendLayout();
		((Control)statusStrip1).SuspendLayout();
		((Control)this).SuspendLayout();
		((Control)groupBox1).Anchor = (AnchorStyles)7;
		((Control)groupBox1).Controls.Add((Control)(object)textBox1);
		((Control)groupBox1).Location = new Point(4, 86);
		((Control)groupBox1).Name = "groupBox1";
		((Control)groupBox1).Size = new Size(390, 360);
		((Control)groupBox1).TabIndex = 17;
		groupBox1.TabStop = false;
		((Control)groupBox1).Text = "日志";
		((Control)textBox1).AllowDrop = true;
		((Control)textBox1).BackColor = Color.FromArgb(196, 225, 209);
		((TextBoxBase)textBox1).BorderStyle = (BorderStyle)1;
		((Control)textBox1).Location = new Point(3, 20);
		((Control)textBox1).Name = "textBox1";
		((TextBoxBase)textBox1).ReadOnly = true;
		textBox1.ScrollBars = (RichTextBoxScrollBars)2;
		((Control)textBox1).Size = new Size(384, 334);
		((Control)textBox1).TabIndex = 34;
		((Control)textBox1).Text = "";
		textBox1.DragDrop += textBox1_DragDrop;
		textBox1.DragEnter += textBox1_DragEnter;
		((Control)textBox1).TextChanged += TextBox1_TextChanged;
		((Control)groupBox4).Anchor = (AnchorStyles)4;
		((Control)groupBox4).Controls.Add((Control)(object)loadFileButton);
		((Control)groupBox4).Controls.Add((Control)(object)ReadUniqueID);
		((Control)groupBox4).Controls.Add((Control)(object)BurnChip);
		((Control)groupBox4).Controls.Add((Control)(object)Remote_Protec);
		((Control)groupBox4).Controls.Add((Control)(object)CleanChip);
		((Control)groupBox4).Controls.Add((Control)(object)ReadChip);
		((Control)groupBox4).Controls.Add((Control)(object)CleanTextbox);
		((Control)groupBox4).Location = new Point(399, 137);
		((Control)groupBox4).Name = "groupBox4";
		((Control)groupBox4).Size = new Size(114, 309);
		((Control)groupBox4).TabIndex = 21;
		groupBox4.TabStop = false;
		((Control)groupBox4).Text = "按钮";
		((Control)loadFileButton).BackColor = Color.Transparent;
		loadFileButton.BaseColor = SystemColors.GradientActiveCaption;
		loadFileButton.BorderColor = SystemColors.GradientActiveCaption;
		loadFileButton.ControlState = (ControlState)1;
		loadFileButton.DownBack = null;
		loadFileButton.DownBaseColor = Color.DarkCyan;
		((Control)loadFileButton).Font = new Font("宋体", 9f, (FontStyle)1, (GraphicsUnit)3, (byte)134);
		((Control)loadFileButton).ForeColor = SystemColors.ControlText;
		loadFileButton.InnerBorderColor = Color.White;
		((Control)loadFileButton).Location = new Point(8, 18);
		loadFileButton.MouseBack = null;
		((Control)loadFileButton).Name = "loadFileButton";
		loadFileButton.NormlBack = null;
		loadFileButton.Radius = 30;
		loadFileButton.RoundStyle = (RoundStyle)15;
		((Control)loadFileButton).Size = new Size(99, 31);
		((Control)loadFileButton).TabIndex = 6;
		((Control)loadFileButton).Text = "加载文件";
		((ButtonBase)loadFileButton).UseVisualStyleBackColor = false;
		((Control)loadFileButton).Click += loadFileButton_Click;
		((Control)ReadUniqueID).BackColor = Color.Transparent;
		ReadUniqueID.BaseColor = SystemColors.GradientActiveCaption;
		ReadUniqueID.BorderColor = SystemColors.GradientActiveCaption;
		ReadUniqueID.ControlState = (ControlState)1;
		ReadUniqueID.DownBack = null;
		ReadUniqueID.DownBaseColor = Color.DarkCyan;
		((Control)ReadUniqueID).Font = new Font("宋体", 9f, (FontStyle)1, (GraphicsUnit)3, (byte)134);
		((Control)ReadUniqueID).ForeColor = SystemColors.ControlText;
		((Control)ReadUniqueID).Location = new Point(9, 96);
		ReadUniqueID.MouseBack = null;
		((Control)ReadUniqueID).Name = "ReadUniqueID";
		ReadUniqueID.NormlBack = null;
		ReadUniqueID.Radius = 30;
		ReadUniqueID.RoundStyle = (RoundStyle)15;
		((Control)ReadUniqueID).Size = new Size(99, 31);
		((Control)ReadUniqueID).TabIndex = 5;
		((Control)ReadUniqueID).Text = "读取ID号";
		((ButtonBase)ReadUniqueID).UseVisualStyleBackColor = false;
		((Control)ReadUniqueID).Click += ReadUniqueID_Click;
		((Control)BurnChip).BackColor = Color.Transparent;
		BurnChip.BaseColor = SystemColors.GradientActiveCaption;
		BurnChip.BorderColor = SystemColors.GradientActiveCaption;
		BurnChip.ControlState = (ControlState)1;
		BurnChip.DownBack = null;
		BurnChip.DownBaseColor = Color.DarkCyan;
		((Control)BurnChip).Font = new Font("宋体", 9f, (FontStyle)1, (GraphicsUnit)3, (byte)134);
		((Control)BurnChip).ForeColor = SystemColors.ControlText;
		((Control)BurnChip).Location = new Point(9, 270);
		BurnChip.MouseBack = null;
		((Control)BurnChip).Name = "BurnChip";
		BurnChip.NormlBack = null;
		BurnChip.Radius = 30;
		BurnChip.RoundStyle = (RoundStyle)15;
		((Control)BurnChip).Size = new Size(99, 31);
		((Control)BurnChip).TabIndex = 4;
		((Control)BurnChip).Text = "烧录芯片";
		((ButtonBase)BurnChip).UseVisualStyleBackColor = false;
		((Control)BurnChip).Click += BurnChip_Click;
		((Control)BurnChip).KeyDown += BurnChip_KeyDown;
		((Control)Remote_Protec).BackColor = Color.Transparent;
		Remote_Protec.BaseColor = SystemColors.GradientActiveCaption;
		Remote_Protec.BorderColor = SystemColors.GradientActiveCaption;
		Remote_Protec.ControlState = (ControlState)1;
		Remote_Protec.DownBack = null;
		Remote_Protec.DownBaseColor = Color.DarkCyan;
		((Control)Remote_Protec).Font = new Font("宋体", 9f, (FontStyle)1, (GraphicsUnit)3, (byte)134);
		((Control)Remote_Protec).ForeColor = SystemColors.ControlText;
		((Control)Remote_Protec).Location = new Point(9, 226);
		Remote_Protec.MouseBack = null;
		((Control)Remote_Protec).Name = "Remote_Protec";
		Remote_Protec.NormlBack = null;
		Remote_Protec.Radius = 30;
		Remote_Protec.RoundStyle = (RoundStyle)15;
		((Control)Remote_Protec).Size = new Size(99, 31);
		((Control)Remote_Protec).TabIndex = 3;
		((Control)Remote_Protec).Text = "解除保护";
		((ButtonBase)Remote_Protec).UseVisualStyleBackColor = false;
		((Control)Remote_Protec).Click += Remote_Protec_Click;
		((Control)CleanChip).BackColor = Color.Transparent;
		CleanChip.BaseColor = SystemColors.GradientActiveCaption;
		CleanChip.BorderColor = SystemColors.GradientActiveCaption;
		CleanChip.ControlState = (ControlState)1;
		CleanChip.DownBack = null;
		CleanChip.DownBaseColor = Color.DarkCyan;
		((Control)CleanChip).Enabled = false;
		((Control)CleanChip).Font = new Font("宋体", 9f, (FontStyle)1, (GraphicsUnit)3, (byte)134);
		((Control)CleanChip).ForeColor = SystemColors.ControlText;
		((Control)CleanChip).Location = new Point(9, 182);
		CleanChip.MouseBack = null;
		((Control)CleanChip).Name = "CleanChip";
		CleanChip.NormlBack = null;
		CleanChip.Radius = 30;
		CleanChip.RoundStyle = (RoundStyle)15;
		((Control)CleanChip).Size = new Size(99, 31);
		((Control)CleanChip).TabIndex = 2;
		((Control)CleanChip).Text = "擦除芯片";
		((ButtonBase)CleanChip).UseVisualStyleBackColor = false;
		((Control)CleanChip).Click += CleanChip_Click;
		((Control)ReadChip).BackColor = Color.Transparent;
		ReadChip.BaseColor = SystemColors.GradientActiveCaption;
		ReadChip.BorderColor = SystemColors.GradientActiveCaption;
		ReadChip.ControlState = (ControlState)1;
		ReadChip.DownBack = null;
		ReadChip.DownBaseColor = Color.DarkCyan;
		((Control)ReadChip).Font = new Font("宋体", 9f, (FontStyle)1, (GraphicsUnit)3, (byte)134);
		((Control)ReadChip).ForeColor = SystemColors.ControlText;
		((Control)ReadChip).Location = new Point(9, 140);
		ReadChip.MouseBack = null;
		((Control)ReadChip).Name = "ReadChip";
		ReadChip.NormlBack = null;
		ReadChip.Radius = 30;
		ReadChip.RoundStyle = (RoundStyle)15;
		((Control)ReadChip).Size = new Size(99, 31);
		((Control)ReadChip).TabIndex = 1;
		((Control)ReadChip).Text = "读取芯片";
		((ButtonBase)ReadChip).UseVisualStyleBackColor = false;
		((Control)ReadChip).Click += ReadChip_Click;
		((Control)CleanTextbox).BackColor = Color.Transparent;
		CleanTextbox.BaseColor = SystemColors.GradientActiveCaption;
		CleanTextbox.BorderColor = SystemColors.GradientActiveCaption;
		CleanTextbox.ControlState = (ControlState)1;
		CleanTextbox.DownBack = null;
		CleanTextbox.DownBaseColor = Color.DarkCyan;
		((Control)CleanTextbox).Font = new Font("宋体", 9f, (FontStyle)1, (GraphicsUnit)3, (byte)134);
		((Control)CleanTextbox).ForeColor = SystemColors.ControlText;
		CleanTextbox.InnerBorderColor = Color.White;
		((Control)CleanTextbox).Location = new Point(9, 55);
		CleanTextbox.MouseBack = null;
		((Control)CleanTextbox).Name = "CleanTextbox";
		CleanTextbox.NormlBack = null;
		CleanTextbox.Radius = 30;
		CleanTextbox.RoundStyle = (RoundStyle)15;
		((Control)CleanTextbox).Size = new Size(99, 31);
		((Control)CleanTextbox).TabIndex = 0;
		((Control)CleanTextbox).Text = "清空日志";
		((ButtonBase)CleanTextbox).UseVisualStyleBackColor = false;
		((Control)CleanTextbox).Click += CleanTextbox_Click;
		groupBox2.AutoSizeMode = (AutoSizeMode)0;
		((Control)groupBox2).Controls.Add((Control)(object)ChipType);
		((Control)groupBox2).Location = new Point(398, 86);
		((Control)groupBox2).Name = "groupBox2";
		((Control)groupBox2).Size = new Size(115, 45);
		((Control)groupBox2).TabIndex = 24;
		groupBox2.TabStop = false;
		((Control)groupBox2).Text = "型号";
		((ComboBox)ChipType).DrawMode = (DrawMode)1;
		((ComboBox)ChipType).DropDownStyle = (ComboBoxStyle)2;
		((ListControl)ChipType).FormattingEnabled = true;
		((ComboBox)ChipType).Items.AddRange(new object[111]
		{
			"24C01", "24C02", "24C04", "24C08", "24C12", "24C16", "24C32", "24C64", "24C256", "24C1024",
			"STM8L052C6", "STM8S003F3", "STM8S003K3", "STM8S005C6", "STM8S005K6", "STM8S007C8", "STM8S103F2", "STM8S103F3", "STM8S103K3", "STM8S105x4",
			"STM8S105x6", "STM8S207C6", "STM8S207C8", "STM8S207CB", "STM8S207K6", "STM8S207K8", "STM8S207M8", "STM8S207MB", "STM8S207R6", "STM8S207R8",
			"STM8S207RB", "STM8S207S6", "STM8S207S8", "STM8S207SB", "STM8S208C6", "STM8S208C8", "STM8S208CB", "STM8S208K6", "STM8S208K8", "STM8S208M8",
			"STM8S208MB", "STM8S208R6", "STM8S208R8", "STM8S208RB", "STM8S208S6", "STM8S208S8", "STM8S208SB", "HXS320F28027", "HXS320F2800137EDE", "F280025EDD",
			"TMS320F28023", "TMS320F28027", "TMS320F28034", "TMS320F280025", "TMS320F2800135", "TMS320F2800137", "STM32系列", "R5F10LGG", "R5F1006A", "R5F100FC",
			"R5F100FE", "R5F100FG", "R5F100FL", "R5F100LF", "R5F100LG", "R5F102AA", "R5F104JG", "R7F0C907", "R7F0C908", "R7FA2L1AB3CFP",
			"Rx24T", "Rx23T5", "Rx26T", "Rx26T-L", "Rx66T", "BAT32G133", "BAT32G135", "BAT32G135B", "BAT32G137", "BAT32G137GH32FP",
			"BAT32G139", "FU6812", "FU6562T", "FU7562Q", "FU7512P", "FR38PIN", "FS9236AS", "WM48PIN1", "WM48PIN2", "SC92F8003B",
			"SC95F8615", "SC95F8615B", "SC95F8616B", "SC95F8671", "SC95F8675", "SC95R503M16U", "SC95R503M28U", "SC32R803TR8", "SC32R602", "SC32F10GS7",
			"SC32F12TK9", "SC32M155C6", "SC32M155G6", "SC32M155C7", "SC32L14TR8", "SWM221xB", "ES8H0384FLLP", "EWFS030", "LKS32MC07x", "LKS32MC07x-InEE",
			"R5F526TBADFM"
		});
		((Control)ChipType).Location = new Point(2, 14);
		ChipType.MouseColor = SystemColors.GradientActiveCaption;
		ChipType.MouseGradientColor = SystemColors.GradientActiveCaption;
		((Control)ChipType).Name = "ChipType";
		((Control)ChipType).Size = new Size(115, 26);
		((Control)ChipType).TabIndex = 34;
		ChipType.WaterText = "";
		((ComboBox)ChipType).SelectedIndexChanged += ChipType_SelectedIndexChanged;
		((Control)linkLabel1).AutoSize = true;
		((Control)linkLabel1).Font = new Font("Georgia", 27.75f, (FontStyle)1, (GraphicsUnit)3, (byte)0);
		linkLabel1.LinkColor = Color.LightSeaGreen;
		((Control)linkLabel1).Location = new Point(4, 35);
		((Control)linkLabel1).Name = "linkLabel1";
		((Control)linkLabel1).Size = new Size(291, 54);
		((Control)linkLabel1).TabIndex = 26;
		linkLabel1.TabStop = true;
		((Control)linkLabel1).Text = "MEGMEET";
		linkLabel1.VisitedLinkColor = Color.FromArgb(255, 128, 0);
		((Control)linkLabel1).Click += linkLabel1_Click;
		((RadioButton)skinRadioButton1).AutoCheck = false;
		((Control)skinRadioButton1).AutoSize = true;
		((Control)skinRadioButton1).BackColor = Color.Transparent;
		skinRadioButton1.BaseColor = Color.Green;
		skinRadioButton1.ControlState = (ControlState)0;
		skinRadioButton1.DefaultRadioButtonWidth = 14;
		skinRadioButton1.DownBack = null;
		((Control)skinRadioButton1).Font = new Font("微软雅黑", 9f, (FontStyle)1, (GraphicsUnit)3, (byte)134);
		((Control)skinRadioButton1).Location = new Point(407, 59);
		skinRadioButton1.MouseBack = null;
		((Control)skinRadioButton1).Name = "skinRadioButton1";
		skinRadioButton1.NormlBack = null;
		skinRadioButton1.SelectedDownBack = null;
		skinRadioButton1.SelectedMouseBack = null;
		skinRadioButton1.SelectedNormlBack = null;
		((Control)skinRadioButton1).Size = new Size(48, 23);
		((Control)skinRadioButton1).TabIndex = 31;
		((RadioButton)skinRadioButton1).TabStop = true;
		((Control)skinRadioButton1).Text = "ST";
		((ButtonBase)skinRadioButton1).UseVisualStyleBackColor = false;
		((Control)skinRadioButton1).Click += label1_Click;
		((RadioButton)skinRadioButton2).AutoCheck = false;
		((Control)skinRadioButton2).AutoSize = true;
		((Control)skinRadioButton2).BackColor = Color.PaleTurquoise;
		skinRadioButton2.BaseColor = Color.DeepSkyBlue;
		skinRadioButton2.ControlState = (ControlState)0;
		skinRadioButton2.DefaultRadioButtonWidth = 14;
		skinRadioButton2.DownBack = null;
		((Control)skinRadioButton2).Font = new Font("微软雅黑", 9f, (FontStyle)1, (GraphicsUnit)3, (byte)134);
		((Control)skinRadioButton2).Location = new Point(457, 59);
		skinRadioButton2.MouseBack = null;
		((Control)skinRadioButton2).Name = "skinRadioButton2";
		skinRadioButton2.NormlBack = null;
		skinRadioButton2.SelectedDownBack = null;
		skinRadioButton2.SelectedMouseBack = null;
		skinRadioButton2.SelectedNormlBack = null;
		((Control)skinRadioButton2).Size = new Size(61, 23);
		((Control)skinRadioButton2).TabIndex = 32;
		((RadioButton)skinRadioButton2).TabStop = true;
		((Control)skinRadioButton2).Text = "DSP";
		((ButtonBase)skinRadioButton2).UseVisualStyleBackColor = false;
		((Control)skinRadioButton2).Click += label2_Click;
		((RadioButton)skinRadioButton3).AutoCheck = false;
		((Control)skinRadioButton3).AutoSize = true;
		((Control)skinRadioButton3).BackColor = Color.Transparent;
		skinRadioButton3.BaseColor = Color.Orange;
		skinRadioButton3.ControlState = (ControlState)0;
		skinRadioButton3.DefaultRadioButtonWidth = 14;
		skinRadioButton3.DownBack = null;
		((Control)skinRadioButton3).Font = new Font("微软雅黑", 9f, (FontStyle)1, (GraphicsUnit)3, (byte)134);
		((Control)skinRadioButton3).Location = new Point(358, 59);
		skinRadioButton3.MouseBack = null;
		((Control)skinRadioButton3).Name = "skinRadioButton3";
		skinRadioButton3.NormlBack = null;
		skinRadioButton3.SelectedDownBack = null;
		skinRadioButton3.SelectedMouseBack = null;
		skinRadioButton3.SelectedNormlBack = null;
		((Control)skinRadioButton3).Size = new Size(48, 23);
		((Control)skinRadioButton3).TabIndex = 33;
		((RadioButton)skinRadioButton3).TabStop = true;
		((Control)skinRadioButton3).Text = "EE";
		((ButtonBase)skinRadioButton3).UseVisualStyleBackColor = false;
		((Control)skinRadioButton3).Click += SkinRadioButton3_Click;
		((ToolStripItem)ProgressLabel).Name = "ProgressLabel";
		((ToolStripItem)ProgressLabel).Size = new Size(39, 18);
		((ToolStripItem)ProgressLabel).Text = "进度";
		((ToolStripItem)ProgressLabel).Click += ProgressLabel_Click;
		((ToolStripItem)progressBar1).AutoSize = false;
		((ToolStripItem)progressBar1).ForeColor = SystemColors.ActiveCaption;
		((ToolStripItem)progressBar1).Name = "progressBar1";
		((ToolStripItem)progressBar1).Size = new Size(270, 16);
		progressBar1.Style = (ProgressBarStyle)1;
		((ToolStripItem)languageDropButton).DisplayStyle = (ToolStripItemDisplayStyle)1;
		((ToolStripDropDownItem)languageDropButton).DropDownItems.AddRange(new ToolStripItem[2]
		{
			(ToolStripItem)EnglishMenuItem,
			(ToolStripItem)ChineseMenuItem
		});
		((ToolStripItem)languageDropButton).Image = (Image)componentResourceManager.GetObject("languageDropButton.Image");
		((ToolStripItem)languageDropButton).ImageTransparentColor = Color.Magenta;
		((ToolStripItem)languageDropButton).Name = "languageDropButton";
		((ToolStripItem)languageDropButton).Size = new Size(53, 22);
		((ToolStripItem)languageDropButton).Text = "语言";
		((ToolStripItem)languageDropButton).ToolTipText = "text2";
		((ToolStripItem)languageDropButton).Click += languageDropButton_Click;
		((ToolStripItem)EnglishMenuItem).Name = "EnglishMenuItem";
		((ToolStripItem)EnglishMenuItem).Size = new Size(122, 26);
		((ToolStripItem)EnglishMenuItem).Text = "英文";
		((ToolStripItem)EnglishMenuItem).Click += EnglishMenuItem_Click;
		((ToolStripItem)ChineseMenuItem).Name = "ChineseMenuItem";
		((ToolStripItem)ChineseMenuItem).Size = new Size(122, 26);
		((ToolStripItem)ChineseMenuItem).Text = "中文";
		((ToolStripItem)ChineseMenuItem).Click += ChineseMenuItem_Click;
		((Control)statusStrip1).AutoSize = false;
		((ToolStrip)statusStrip1).BackColor = SystemColors.GradientInactiveCaption;
		((ToolStrip)statusStrip1).ImageScalingSize = new Size(20, 20);
		((ToolStrip)statusStrip1).Items.AddRange(new ToolStripItem[4]
		{
			(ToolStripItem)ProgressLabel,
			(ToolStripItem)progressBar1,
			(ToolStripItem)languageDropButton,
			(ToolStripItem)toolStripStatusLabel1
		});
		((Control)statusStrip1).Location = new Point(0, 453);
		((Control)statusStrip1).Name = "statusStrip1";
		((Control)statusStrip1).Size = new Size(519, 24);
		statusStrip1.SizingGrip = false;
		statusStrip1.Stretch = false;
		((Control)statusStrip1).TabIndex = 22;
		((Control)statusStrip1).Text = "statusStrip1";
		((ToolStripItem)toolStripStatusLabel1).Font = new Font("宋体", 9f, (FontStyle)1, (GraphicsUnit)3, (byte)134);
		((ToolStripItem)toolStripStatusLabel1).Name = "toolStripStatusLabel1";
		((ToolStripItem)toolStripStatusLabel1).Size = new Size(137, 18);
		((ToolStripItem)toolStripStatusLabel1).Text = "ST烧录器：未连接";
		((Control)MecButton).BackColor = SystemColors.GradientInactiveCaption;
		((ButtonBase)MecButton).FlatAppearance.BorderSize = 0;
		((ButtonBase)MecButton).FlatStyle = (FlatStyle)0;
		((ButtonBase)MecButton).Image = (Image)componentResourceManager.GetObject("MecButton.Image");
		((Control)MecButton).Location = new Point(241, 35);
		((Control)MecButton).Name = "MecButton";
		((Control)MecButton).Size = new Size(46, 43);
		((Control)MecButton).TabIndex = 34;
		((ButtonBase)MecButton).UseVisualStyleBackColor = false;
		((Control)MecButton).Click += MecButton_Click;
		((Form)this).AcceptButton = (IButtonControl)(object)BurnChip;
		((ContainerControl)this).AutoScaleDimensions = new SizeF(120f, 120f);
		((ContainerControl)this).AutoScaleMode = (AutoScaleMode)2;
		((Form)this).AutoSizeMode = (AutoSizeMode)0;
		((Control)this).BackColor = SystemColors.GradientInactiveCaption;
		((Form)this).ClientSize = new Size(519, 477);
		((UIBaseForm)this).ControlBoxForeColor = Color.Black;
		((Control)this).Controls.Add((Control)(object)MecButton);
		((Control)this).Controls.Add((Control)(object)skinRadioButton3);
		((Control)this).Controls.Add((Control)(object)skinRadioButton2);
		((Control)this).Controls.Add((Control)(object)skinRadioButton1);
		((Control)this).Controls.Add((Control)(object)linkLabel1);
		((Control)this).Controls.Add((Control)(object)groupBox2);
		((Control)this).Controls.Add((Control)(object)groupBox1);
		((Control)this).Controls.Add((Control)(object)groupBox4);
		((Control)this).Controls.Add((Control)(object)statusStrip1);
		((Control)this).Font = new Font("宋体", 9f, (FontStyle)0, (GraphicsUnit)3, (byte)134);
		((Form)this).Icon = (Icon)componentResourceManager.GetObject("$this.Icon");
		((UIBaseForm)this).MaximizeBox = false;
		((Control)this).Name = "MainForm";
		((UIBaseForm)this).RectColor = Color.Transparent;
		((Control)this).Text = "080";
		((UIBaseForm)this).TitleColor = Color.Transparent;
		((UIBaseForm)this).TitleFont = new Font("宋体", 9f, (FontStyle)0, (GraphicsUnit)3, (byte)134);
		((UIBaseForm)this).TitleForeColor = Color.Black;
		((UIForm)this).ZoomScaleRect = new Rectangle(15, 15, 519, 477);
		((Form)this).FormClosed += Form1_Closed;
		((Form)this).Load += MainForm_Load;
		((Control)this).KeyDown += BurnChip_KeyDown;
		((Control)groupBox1).ResumeLayout(false);
		((Control)groupBox4).ResumeLayout(false);
		((Control)groupBox2).ResumeLayout(false);
		((Control)statusStrip1).ResumeLayout(false);
		((Control)statusStrip1).PerformLayout();
		((Control)this).ResumeLayout(false);
		((Control)this).PerformLayout();
	}
}
